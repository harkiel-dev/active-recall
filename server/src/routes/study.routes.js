// server/src/routes/study.routes.js
const express = require('express');
const multer = require('multer');
const prisma = require('../config/prisma');
const { requireAuth } = require('../middleware/auth');
const {
  generateStudyPack,
  generateAnswerExplanation,
  sanitizeText,
} = require('../services/ai.service');

const router = express.Router();
router.use(requireAuth);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const VALID_SOURCE_TYPES = new Set(['PASTED_NOTES', 'TOPIC_PROMPT', 'DOCUMENT_TEXT']);
const VALID_MASTERY_STATUSES = new Set(['NEW', 'LEARNING', 'MASTERED']);

// GET /api/study-sets
router.get('/study-sets', async (req, res, next) => {
  try {
    const studySets = await prisma.studySet.findMany({
      where: {
        userId: req.userId,
        deletedAt: null,
      },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: {
            flashcards: true,
            quizQuestions: true,
          },
        },
        flashcards: {
          select: { mastery: true },
        },
        quizQuestions: {
          select: { isCorrect: true, answeredAt: true },
        },
      },
    });

    const formatted = studySets.map((set) => {
      const masteredCount = set.flashcards.filter((c) => c.mastery === 'MASTERED').length;
      const answeredCount = set.quizQuestions.filter((q) => q.answeredAt !== null).length;
      const correctCount = set.quizQuestions.filter((q) => q.isCorrect === true).length;

      return {
        id: set.id,
        title: set.title,
        courseCode: set.courseCode,
        sourceType: set.sourceType,
        summary: set.summary,
        keyConcepts: set.keyConcepts,
        createdAt: set.createdAt,
        updatedAt: set.updatedAt,
        stats: {
          flashcardCount: set._count.flashcards,
          masteredCount,
          quizQuestionCount: set._count.quizQuestions,
          answeredCount,
          correctCount,
        },
      };
    });

    res.json({ success: true, data: { studySets: formatted } });
  } catch (err) {
    next(err);
  }
});

// POST /api/study-sets
router.post('/study-sets', upload.single('file'), async (req, res, next) => {
  try {
    let title = sanitizeText(req.body?.title, 160);
    const courseCode = req.body?.courseCode ? sanitizeText(req.body.courseCode, 40) : null;
    const rawSourceType = req.body?.sourceType || 'PASTED_NOTES';
    const sourceType = VALID_SOURCE_TYPES.has(rawSourceType) ? rawSourceType : 'PASTED_NOTES';
    let sourceText = sanitizeText(req.body?.sourceText, 15000);

    if (req.file) {
      const fileName = req.file.originalname || 'Uploaded study material';
      if (!title) {
        title = sanitizeText(fileName.replace(/\.[^.]+$/, ''), 160);
      }

      const mime = req.file.mimetype;
      const name = fileName.toLowerCase();

      if (mime === 'application/pdf' || name.endsWith('.pdf')) {
        const { PDFParse } = await import('pdf-parse');
        const parser = new PDFParse({ data: req.file.buffer });
        try {
          const parsed = await parser.getText();
          sourceText = sanitizeText(parsed.text, 15000);
        } finally {
          await parser.destroy();
        }
      } else if (
        mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        || name.endsWith('.docx')
      ) {
        const mammoth = require('mammoth');
        const parsed = await mammoth.extractRawText({ buffer: req.file.buffer });
        sourceText = sanitizeText(parsed.value, 15000);
      } else if (
        mime.startsWith('text/')
        || ['.txt', '.md', '.csv'].some((extension) => name.endsWith(extension))
      ) {
        sourceText = sanitizeText(req.file.buffer.toString('utf8'), 15000);
      } else {
        return res.status(400).json({
          success: false,
          error: {
            message: 'Unsupported file type. Upload PDF, DOCX, TXT, MD, or CSV.',
            code: 'UNSUPPORTED_FILE_TYPE',
          },
        });
      }
    }

    if (!title || !sourceText || sourceText.length < 10) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'A title and at least 10 characters of notes or topic text are required.',
          code: 'VALIDATION_ERROR',
        },
      });
    }

    const pack = await generateStudyPack({
      title,
      courseCode,
      sourceType,
      sourceText,
    });

    const created = await prisma.studySet.create({
      data: {
        userId: req.userId,
        title: pack.title,
        courseCode,
        sourceType,
        sourceText,
        summary: pack.summary,
        keyConcepts: pack.keyConcepts,
        flashcards: {
          create: pack.flashcards.map((card) => ({
            front: card.front,
            back: card.back,
            mastery: 'NEW',
          })),
        },
        quizQuestions: {
          create: pack.quizQuestions.map((q) => ({
            question: q.question,
            options: q.options,
            correctAnswer: q.correctAnswer,
            explanation: q.explanation,
          })),
        },
      },
      include: {
        flashcards: true,
        quizQuestions: true,
      },
    });

    res.status(201).json({ success: true, data: { studySet: created } });
  } catch (err) {
    next(err);
  }
});

// GET /api/study-sets/:id
router.get('/study-sets/:id', async (req, res, next) => {
  try {
    const studySet = await prisma.studySet.findFirst({
      where: {
        id: req.params.id,
        userId: req.userId,
        deletedAt: null,
      },
      include: {
        flashcards: { orderBy: { createdAt: 'asc' } },
        quizQuestions: { orderBy: { createdAt: 'asc' } },
      },
    });

    if (!studySet) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Study set not found.',
          code: 'NOT_FOUND',
        },
      });
    }

    res.json({ success: true, data: { studySet } });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/study-sets/:id (soft delete)
router.delete('/study-sets/:id', async (req, res, next) => {
  try {
    const existing = await prisma.studySet.findFirst({
      where: {
        id: req.params.id,
        userId: req.userId,
        deletedAt: null,
      },
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Study set not found.',
          code: 'NOT_FOUND',
        },
      });
    }

    await prisma.studySet.update({
      where: { id: existing.id },
      data: { deletedAt: new Date() },
    });

    res.json({ success: true, data: { deletedId: existing.id } });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/flashcards/:id/review
router.patch('/flashcards/:id/review', async (req, res, next) => {
  try {
    const mastery = req.body?.mastery;
    if (!VALID_MASTERY_STATUSES.has(mastery)) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Mastery must be one of NEW, LEARNING, or MASTERED.',
          code: 'INVALID_MASTERY_STATUS',
        },
      });
    }

    const card = await prisma.flashcard.findUnique({
      where: { id: req.params.id },
      include: { studySet: true },
    });

    if (!card || card.studySet.userId !== req.userId || card.studySet.deletedAt !== null) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Flashcard not found.',
          code: 'NOT_FOUND',
        },
      });
    }

    const updated = await prisma.flashcard.update({
      where: { id: card.id },
      data: {
        mastery,
        reviewedAt: new Date(),
      },
    });

    res.json({ success: true, data: { flashcard: updated } });
  } catch (err) {
    next(err);
  }
});

// POST /api/quizzes/:questionId/explanation
router.post('/quizzes/:questionId/explanation', async (req, res, next) => {
  try {
    const question = await prisma.quizQuestion.findUnique({
      where: { id: req.params.questionId },
      include: { studySet: true },
    });

    if (!question || question.studySet.userId !== req.userId || question.studySet.deletedAt !== null) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Quiz question not found.',
          code: 'NOT_FOUND',
        },
      });
    }

    const explanation = await generateAnswerExplanation({
      question: question.question,
      options: question.options,
      correctAnswer: question.correctAnswer,
      selectedAnswer: sanitizeText(req.body?.answer, 300),
      sourceText: question.studySet.sourceText,
    });

    res.json({
      success: true,
      data: { explanation },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/quizzes/:questionId/answer
router.post('/quizzes/:questionId/answer', async (req, res, next) => {
  try {
    const selectedAnswer = sanitizeText(req.body?.answer, 300);
    if (!selectedAnswer) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'An answer selection is required.',
          code: 'VALIDATION_ERROR',
        },
      });
    }

    const question = await prisma.quizQuestion.findUnique({
      where: { id: req.params.questionId },
      include: { studySet: true },
    });

    if (!question || question.studySet.userId !== req.userId || question.studySet.deletedAt !== null) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Quiz question not found.',
          code: 'NOT_FOUND',
        },
      });
    }

    const isCorrect = selectedAnswer === question.correctAnswer;

    const updated = await prisma.quizQuestion.update({
      where: { id: question.id },
      data: {
        userAnswer: selectedAnswer,
        isCorrect,
        answeredAt: new Date(),
      },
    });

    res.json({
      success: true,
      data: {
        question: updated,
        isCorrect,
        correctAnswer: question.correctAnswer,
        explanation: question.explanation,
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
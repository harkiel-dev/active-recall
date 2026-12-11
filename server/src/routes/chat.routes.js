const express = require('express');
const prisma = require('../config/prisma');
const { requireAuth } = require('../middleware/auth');
const { generateChatReply, sanitizeText } = require('../services/ai.service');

const router = express.Router();
const MAX_MESSAGE_LENGTH = 4000;
const MAX_HISTORY_MESSAGES = 12;

const studySetContextSelect = {
  id: true,
  title: true,
  sourceText: true,
  summary: true,
  keyConcepts: true,
  deletedAt: true,
  flashcards: {
    select: { front: true, back: true },
    take: 8,
  },
  quizQuestions: {
    select: { question: true, options: true, correctAnswer: true, explanation: true },
    take: 6,
  },
};

router.use(requireAuth);

function getMessageContent(value) {
  return sanitizeText(value, MAX_MESSAGE_LENGTH);
}

function getConversationTitle(message) {
  return message.replace(/\s+/g, ' ').slice(0, 80);
}

function buildStudyContext(studySet) {
  if (!studySet || studySet.deletedAt) return null;

  const keyConcepts = Array.isArray(studySet.keyConcepts)
    ? studySet.keyConcepts.join(', ')
    : '';
  const flashcards = studySet.flashcards
    .map((card) => `Q: ${card.front}\nA: ${card.back}`)
    .join('\n');
  const quizQuestions = studySet.quizQuestions
    .map((question) => [
      `Question: ${question.question}`,
      `Options: ${Array.isArray(question.options) ? question.options.join(' | ') : ''}`,
      `Correct answer: ${question.correctAnswer}`,
      question.explanation ? `Explanation: ${question.explanation}` : '',
    ].filter(Boolean).join('\n'))
    .join('\n');

  return [
    `Study set: ${studySet.title}`,
    `Summary: ${studySet.summary}`,
    keyConcepts ? `Key concepts: ${keyConcepts}` : '',
    `Source material:\n${studySet.sourceText.slice(0, 10000)}`,
    flashcards ? `Flashcards:\n${flashcards}` : '',
    quizQuestions ? `Quiz questions:\n${quizQuestions}` : '',
  ].filter(Boolean).join('\n\n');
}

async function findOwnedStudySet(studySetId, userId) {
  if (!studySetId) return null;
  return prisma.studySet.findFirst({
    where: { id: studySetId, userId, deletedAt: null },
    select: studySetContextSelect,
  });
}

function sendValidationError(res) {
  return res.status(400).json({
    success: false,
    error: {
      message: `A message between 1 and ${MAX_MESSAGE_LENGTH} characters is required.`,
      code: 'VALIDATION_ERROR',
    },
  });
}

router.get('/conversations', async (req, res, next) => {
  try {
    const conversations = await prisma.chatConversation.findMany({
      where: { userId: req.userId },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        title: true,
        updatedAt: true,
        studySet: { select: { title: true, deletedAt: true } },
        messages: {
          orderBy: { position: 'desc' },
          take: 1,
          select: { content: true },
        },
      },
    });

    res.json({
      success: true,
      data: {
        conversations: conversations.map((conversation) => ({
          id: conversation.id,
          title: conversation.title,
          updatedAt: conversation.updatedAt,
          studySetTitle: conversation.studySet?.deletedAt
            ? null
            : conversation.studySet?.title || null,
          lastMessage: conversation.messages[0]?.content || '',
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/conversations', async (req, res, next) => {
  try {
    const content = getMessageContent(req.body?.message);
    if (!content) return sendValidationError(res);

    if (req.body?.studySetId != null && typeof req.body.studySetId !== 'string') {
      return res.status(400).json({
        success: false,
        error: { message: 'Invalid study set.', code: 'VALIDATION_ERROR' },
      });
    }

    const studySetId = req.body?.studySetId || null;
    const studySet = studySetId
      ? await findOwnedStudySet(studySetId, req.userId)
      : null;

    if (studySetId && !studySet) {
      return res.status(404).json({
        success: false,
        error: { message: 'Study set not found.', code: 'NOT_FOUND' },
      });
    }

    const reply = await generateChatReply({
      messages: [{ role: 'USER', content }],
      studyContext: buildStudyContext(studySet),
    });

    const conversation = await prisma.chatConversation.create({
      data: {
        userId: req.userId,
        studySetId,
        title: getConversationTitle(content),
        messages: {
          create: [
            { position: 0, role: 'USER', content },
            { position: 1, role: 'ASSISTANT', content: reply },
          ],
        },
      },
      include: {
        studySet: { select: { id: true, title: true } },
        messages: {
          orderBy: { position: 'asc' },
          select: { id: true, role: true, content: true, createdAt: true },
        },
      },
    });

    res.status(201).json({ success: true, data: { conversation } });
  } catch (err) {
    next(err);
  }
});

router.get('/conversations/:id', async (req, res, next) => {
  try {
    const conversation = await prisma.chatConversation.findFirst({
      where: { id: req.params.id, userId: req.userId },
      select: {
        id: true,
        title: true,
        updatedAt: true,
        studySet: { select: { id: true, title: true, deletedAt: true } },
        messages: {
          orderBy: { position: 'asc' },
          select: { id: true, role: true, content: true, createdAt: true },
        },
      },
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        error: { message: 'Conversation not found.', code: 'NOT_FOUND' },
      });
    }

    res.json({
      success: true,
      data: {
        conversation: {
          ...conversation,
          studySet: conversation.studySet?.deletedAt ? null : conversation.studySet,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/conversations/:id/messages', async (req, res, next) => {
  try {
    const content = getMessageContent(req.body?.message);
    if (!content) return sendValidationError(res);

    const conversation = await prisma.chatConversation.findFirst({
      where: { id: req.params.id, userId: req.userId },
      select: {
        id: true,
        studySet: { select: studySetContextSelect },
        messages: {
          orderBy: { position: 'desc' },
          take: MAX_HISTORY_MESSAGES,
          select: { role: true, content: true, position: true },
        },
      },
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        error: { message: 'Conversation not found.', code: 'NOT_FOUND' },
      });
    }

    const lastPosition = conversation.messages[0]?.position ?? -1;
    const history = conversation.messages
      .reverse()
      .map(({ role, content: messageContent }) => ({ role, content: messageContent }));
    const reply = await generateChatReply({
      messages: [...history, { role: 'USER', content }],
      studyContext: buildStudyContext(conversation.studySet),
    });

    const [userMessage, assistantMessage, updatedConversation] = await prisma.$transaction([
      prisma.chatMessage.create({
        data: {
          conversationId: conversation.id,
          position: lastPosition + 1,
          role: 'USER',
          content,
        },
        select: { id: true, role: true, content: true, createdAt: true },
      }),
      prisma.chatMessage.create({
        data: {
          conversationId: conversation.id,
          position: lastPosition + 2,
          role: 'ASSISTANT',
          content: reply,
        },
        select: { id: true, role: true, content: true, createdAt: true },
      }),
      prisma.chatConversation.update({
        where: { id: conversation.id },
        data: { updatedAt: new Date() },
        select: { updatedAt: true },
      }),
    ]);

    res.json({
      success: true,
      data: {
        messages: [userMessage, assistantMessage],
        updatedAt: updatedConversation.updatedAt,
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

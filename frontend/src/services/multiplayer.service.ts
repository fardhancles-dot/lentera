import { multiplayerRepository } from '../repositories/multiplayer.repository';
import type { Json } from '../types/database';
import type { LessonAnswer, LessonQuestion } from './lesson.service';
import { parseLessonQuestions } from './lesson.service';
import type {
  MpAnswerResult,
  MpInvite,
  MpMatch,
  MpMatchQuestions,
  MpMatchStatus,
  MpMatchSummary,
  MpPlayer,
  MpQueueResult,
  MpQuestionEntry,
  MpQuickJoinResult,
  MpRespondResult,
  MpSendInviteResult,
  MpState,
  MpSubject,
  MpUser,
} from '../types/multiplayer';

const ERROR_MESSAGES: Record<string, string> = {
  invite_cooldown: 'Tunggu 5 detik sebelum mengirim undangan berikutnya.',
  invite_blocked: 'Kamu diblokir dari mengirim undangan ke pemain ini selama 5 menit.',
  invite_active: 'Undangan ke pemain ini masih menunggu jawaban.',
  invite_not_friend: 'Kamu hanya dapat mengundang pemain yang sudah berteman.',
  invite_self: 'Kamu tidak dapat mengundang dirimu sendiri.',
  invite_not_found: 'Undangan tidak ditemukan.',
  invite_forbidden: 'Undangan ini bukan untukmu.',
  invite_expired: 'Undangan sudah kedaluwarsa.',
  invite_closed: 'Undangan ini sudah diproses sebelumnya.',
  invite_action_invalid: 'Aksi undangan tidak dikenali.',
  subject_not_found: 'Mata pelajaran tidak ditemukan.',
  not_enough_questions:
    'Bank soal mata pelajaran ini belum memiliki 25 soal aktif. Pertandingan tidak dimulai agar soal tetap lengkap.',
  player_busy: 'Pemain sedang berada dalam pertandingan lain.',
  need_opponent: 'Undang teman atau cari lawan terlebih dahulu.',
  not_match_owner: 'Hanya pemilik lobby yang dapat memulai pertandingan.',
  match_not_waiting: 'Pertandingan ini sudah dimulai atau dibatalkan.',
  match_not_found: 'Pertandingan tidak ditemukan.',
  match_forbidden: 'Kamu tidak terdaftar dalam pertandingan ini.',
  match_not_active: 'Pertandingan belum dimulai.',
  question_not_in_match: 'Soal tidak ada dalam paket pertandingan ini.',
  question_position_invalid: 'Nomor soal tidak valid.',
  not_authenticated: 'Sesi kamu berakhir. Masuk kembali untuk melanjutkan.',
};

function messageFor(error: unknown): Error {
  const raw = error instanceof Error ? error.message : 'Permintaan multiplayer gagal.';
  const key = Object.keys(ERROR_MESSAGES).find((candidate) => raw.includes(candidate));
  return new Error(key ? ERROR_MESSAGES[key]! : raw);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const asString = (value: unknown, fallback = ''): string =>
  typeof value === 'string' ? value : fallback;
const asNumber = (value: unknown, fallback = 0): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;
const asBoolean = (value: unknown, fallback = false): boolean =>
  typeof value === 'boolean' ? value : fallback;
const asNullableString = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value : null;

function parseUser(value: unknown): MpUser {
  const r = asRecord(value);
  return {
    userId: asString(r.userId),
    username: asString(r.username, 'pemain'),
    displayName: asString(r.displayName, 'Pemain'),
    avatarKey: asString(r.avatarKey, 'sprout'),
    avatarUrl: asNullableString(r.avatarUrl),
    level: Math.max(1, asNumber(r.level, 1)),
  };
}

function parsePlayer(value: unknown): MpPlayer {
  const r = asRecord(value);
  return {
    ...parseUser(r),
    slot: asNumber(r.slot, 1),
    score: Math.max(0, asNumber(r.score)),
    correctCount: Math.max(0, asNumber(r.correctCount)),
    currentLevel: Math.max(1, asNumber(r.currentLevel, 1)),
    finished: asBoolean(r.finished),
    left: asBoolean(r.left),
    online: asBoolean(r.online),
  };
}

function parseStatus(value: unknown): MpMatchStatus {
  return value === 'countdown' || value === 'active' || value === 'completed' || value === 'cancelled'
    ? value
    : 'waiting';
}

function parseMatch(value: unknown): MpMatch {
  const r = asRecord(value);
  return {
    id: asString(r.id),
    code: asString(r.code),
    subjectId: asString(r.subjectId),
    subjectName: asString(r.subjectName),
    subjectSlug: asString(r.subjectSlug),
    mode: asString(r.mode, 'Normal'),
    visibility: r.visibility === 'public' ? 'public' : 'private',
    kind:
      r.kind === 'random' || r.kind === 'quickjoin' || r.kind === 'room' ? r.kind : 'invite',
    status: parseStatus(r.status),
    ownerId: asString(r.ownerId),
    inviteeId: asNullableString(r.inviteeId),
    isOwner: asBoolean(r.isOwner),
    countdownEndsAt: asNullableString(r.countdownEndsAt),
    startedAt: asNullableString(r.startedAt),
    completedAt: asNullableString(r.completedAt),
    serverNow: asNullableString(r.serverNow),
    questionCount: Math.max(0, asNumber(r.questionCount)),
    players: asArray(r.players).map(parsePlayer),
  };
}

function parseInvite(value: unknown): MpInvite | null {
  if (!value) return null;
  const r = asRecord(value);
  if (!r.id) return null;
  return {
    id: asString(r.id),
    fromUser: r.fromUser ? parseUser(r.fromUser) : null,
    subjectId: asString(r.subjectId),
    subjectName: asString(r.subjectName),
    mode: asString(r.mode, 'Normal'),
    visibility: r.visibility === 'public' ? 'public' : 'private',
    matchId: asString(r.matchId),
    createdAt: asString(r.createdAt),
    expiresAt: asString(r.expiresAt),
  };
}

function parseState(value: Json): MpState {
  const r = asRecord(value);
  const match = r.match ? asRecord(r.match) : null;
  const summary: MpMatchSummary | null =
    match && match.id
      ? {
          id: asString(match.id),
          code: asString(match.code),
          status: parseStatus(match.status),
          kind:
            match.kind === 'random' || match.kind === 'quickjoin' || match.kind === 'room'
              ? match.kind
              : 'invite',
          subjectName: asString(match.subjectName),
          ownerId: asString(match.ownerId),
          isOwner: asBoolean(match.isOwner),
          countdownEndsAt: asNullableString(match.countdownEndsAt),
          playerCount: Math.max(0, asNumber(match.playerCount)),
        }
      : null;
  return {
    invite: parseInvite(r.invite),
    match: summary,
    inQueue: asBoolean(r.inQueue),
    serverNow: asNullableString(r.serverNow),
    inviteCooldownSeconds: Math.max(0, asNumber(r.inviteCooldownSeconds)),
  };
}

async function run<T>(task: () => Promise<Json>, parse: (value: Json) => T): Promise<T> {
  try {
    return parse(await task());
  } catch (error) {
    throw messageFor(error);
  }
}

export const multiplayerService = {
  async getSubjects(): Promise<MpSubject[]> {
    const value = await run(() => multiplayerRepository.subjects(), (v) => v);
    return asArray(value).map((item) => {
      const r = asRecord(item);
      return {
        id: asString(r.id),
        slug: asString(r.slug),
        name: asString(r.name, 'Mapel'),
        shortName: asNullableString(r.shortName),
        iconKey: asString(r.iconKey, 'book'),
        accentColor: asString(r.accentColor, '#58CC02'),
      } satisfies MpSubject;
    });
  },

  getState(): Promise<MpState> {
    return run(() => multiplayerRepository.state(), parseState);
  },

  async sendInvite(
    toUserId: string,
    subjectId: string,
    mode: string,
    visibility: string,
  ): Promise<MpSendInviteResult> {
    try {
      const r = asRecord(
        await multiplayerRepository.sendInvite(toUserId, subjectId, mode, visibility),
      );
      return {
        inviteId: asString(r.inviteId),
        matchId: asString(r.matchId),
        expiresAt: asString(r.expiresAt),
        cooldownSeconds: Math.max(1, asNumber(r.cooldownSeconds, 5)),
      };
    } catch (error) {
      throw messageFor(error);
    }
  },

  async respondInvite(
    inviteId: string,
    action: 'accept' | 'decline' | 'block',
  ): Promise<MpRespondResult> {
    try {
      const r = asRecord(await multiplayerRepository.respondInvite(inviteId, action));
      const status = asString(r.status, action === 'accept' ? 'accepted' : action === 'block' ? 'blocked' : 'declined');
      return {
        status: status === 'accepted' || status === 'blocked' ? status : 'declined',
        matchId: asNullableString(r.matchId) ?? undefined,
      };
    } catch (error) {
      throw messageFor(error);
    }
  },

  openRoom(subjectId: string, mode: string, visibility: string): Promise<string | null> {
    return run(() => multiplayerRepository.openRoom(subjectId, mode, visibility), (value) =>
      asNullableString(asRecord(value).matchId),
    );
  },

  quickJoin(): Promise<MpQuickJoinResult> {
    return run(() => multiplayerRepository.quickJoin(), (value) => {
      const r = asRecord(value);
      return { found: asBoolean(r.found), matchId: asNullableString(r.matchId) ?? undefined };
    });
  },

  queueTick(subjectId: string, mode: string): Promise<MpQueueResult> {
    return run(() => multiplayerRepository.queueTick(subjectId, mode), (value) => {
      const r = asRecord(value);
      return {
        status: r.status === 'matched' ? 'matched' : 'searching',
        matchId: asNullableString(r.matchId) ?? undefined,
        waitingCount: Math.max(0, asNumber(r.waitingCount)),
      };
    });
  },

  async queueLeave(): Promise<void> {
    try {
      await multiplayerRepository.queueLeave();
    } catch {
      // Pembatalan antrean bersifat best-effort; antrean kedaluwarsa sendiri.
    }
  },

  lobby(matchId: string): Promise<MpMatch> {
    return run(() => multiplayerRepository.lobby(matchId), parseMatch);
  },

  async startMatch(matchId: string): Promise<MpMatch> {
    try {
      return parseMatch(await multiplayerRepository.startMatch(matchId));
    } catch (error) {
      throw messageFor(error);
    }
  },

  questions(matchId: string): Promise<MpMatchQuestions> {
    return run(() => multiplayerRepository.questions(matchId), (value) => {
      const r = asRecord(value);
      const rawQuestions = asArray(r.questions);
      const questions: MpQuestionEntry[] = rawQuestions.map((item, index) => {
        const row = asRecord(item);
        const parsed = parseLessonQuestions([item])[0] as LessonQuestion | undefined;
        return {
          position: Math.max(1, asNumber(row.position, index + 1)),
          question: parsed as LessonQuestion,
        };
      });
      if (questions.some((entry) => !entry.question)) {
        throw new Error('Paket soal pertandingan tidak valid.');
      }
      const matchRaw = asRecord(r.match);
      return {
        id: asString(r.id),
        code: asString(r.code),
        subjectName: asString(r.subjectName),
        mode: asString(r.mode, 'Normal'),
        status: parseStatus(r.status),
        countdownEndsAt: asNullableString(r.countdownEndsAt),
        serverNow: asNullableString(r.serverNow),
        total: Math.max(0, asNumber(r.total, questions.length)),
        questions,
        match: parseMatch(matchRaw),
      } satisfies MpMatchQuestions;
    });
  },

  async answer(matchId: string, position: number, answer: LessonAnswer): Promise<MpAnswerResult> {
    try {
      const r = asRecord(
        await multiplayerRepository.answer(matchId, position, answer as unknown as Json),
      );
      return {
        position: asNumber(r.position, position),
        questionId: asString(r.questionId),
        isCorrect: asBoolean(r.isCorrect),
        pointsAwarded: asNumber(r.pointsAwarded),
        alreadyAnswered: asBoolean(r.alreadyAnswered),
        explanation: asString(r.explanation),
        correctAnswer: asString(r.correctAnswer),
        score: Math.max(0, asNumber(r.score)),
        correctCount: Math.max(0, asNumber(r.correctCount)),
        currentLevel: Math.max(1, asNumber(r.currentLevel, 1)),
        finished: asBoolean(r.finished),
      };
    } catch (error) {
      throw messageFor(error);
    }
  },

  async leave(matchId: string): Promise<void> {
    try {
      await multiplayerRepository.leave(matchId);
    } catch {
      // Best-effort: lobby juga dibersihkan oleh heartbeat/cleanup.
    }
  },
};

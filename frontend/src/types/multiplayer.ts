import type { LessonQuestion } from '../services/lesson.service';

export type MpMatchStatus = 'waiting' | 'countdown' | 'active' | 'completed' | 'cancelled';

export interface MpUser {
  userId: string;
  username: string;
  displayName: string;
  avatarKey: string;
  avatarUrl: string | null;
  level: number;
}

export interface MpPlayer extends MpUser {
  slot: number;
  score: number;
  correctCount: number;
  currentLevel: number;
  finished: boolean;
  left: boolean;
  online: boolean;
}

export interface MpMatch {
  id: string;
  code: string;
  subjectId: string;
  subjectName: string;
  subjectSlug: string;
  mode: string;
  visibility: 'private' | 'public';
  kind: 'invite' | 'random' | 'quickjoin' | 'room';
  status: MpMatchStatus;
  ownerId: string;
  inviteeId: string | null;
  isOwner: boolean;
  countdownEndsAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  /** Waktu server saat payload dibuat; dipakai untuk hitung mundur tanpa jam perangkat. */
  serverNow: string | null;
  questionCount: number;
  players: MpPlayer[];
}

export interface MpInvite {
  id: string;
  fromUser: MpUser | null;
  subjectId: string;
  subjectName: string;
  mode: string;
  visibility: 'private' | 'public';
  matchId: string;
  createdAt: string;
  expiresAt: string;
}

export interface MpMatchSummary {
  id: string;
  code: string;
  status: MpMatchStatus;
  kind: MpMatch['kind'];
  subjectName: string;
  ownerId: string;
  isOwner: boolean;
  countdownEndsAt: string | null;
  playerCount: number;
}

export interface MpState {
  invite: MpInvite | null;
  match: MpMatchSummary | null;
  inQueue: boolean;
  serverNow: string | null;
  inviteCooldownSeconds: number;
}

export interface MpSubject {
  id: string;
  slug: string;
  name: string;
  shortName: string | null;
  iconKey: string;
  accentColor: string;
}

export interface MpSendInviteResult {
  inviteId: string;
  matchId: string;
  expiresAt: string;
  cooldownSeconds: number;
}

export interface MpRespondResult {
  status: 'accepted' | 'declined' | 'blocked';
  matchId?: string;
}

export interface MpQuickJoinResult {
  found: boolean;
  matchId?: string;
}

export interface MpQueueResult {
  status: 'searching' | 'matched';
  matchId?: string;
  waitingCount?: number;
}

export interface MpQuestionEntry {
  position: number;
  question: LessonQuestion;
}

export interface MpMatchQuestions {
  id: string;
  code: string;
  subjectName: string;
  mode: string;
  status: MpMatchStatus;
  countdownEndsAt: string | null;
  serverNow: string | null;
  total: number;
  questions: MpQuestionEntry[];
  match: MpMatch;
}

export interface MpAnswerResult {
  position: number;
  questionId: string;
  isCorrect: boolean;
  pointsAwarded: number;
  alreadyAnswered: boolean;
  explanation: string;
  correctAnswer: string;
  score: number;
  correctCount: number;
  currentLevel: number;
  finished: boolean;
}

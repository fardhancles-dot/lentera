import { apiClient } from '../services/api/client';
import type {
  CourseLevelRow,
  CourseRow,
  LearningNodeRow,
  LearningSectionRow,
  LessonQuestionStatsRow,
  LessonRow,
  SubjectOverviewRow,
  SubjectRow,
  UnitRow,
} from '../types/database';

/**
 * Pembacaan kurikulum. Agregasi katalog, chunking id, dan fallback view
 * `subject_overview` berada di backend, sehingga frontend hanya menerima data.
 */
export const curriculumRepository = {
  listSubjects(): Promise<SubjectOverviewRow[]> {
    return apiClient.get<SubjectOverviewRow[]>('/curriculum/catalog');
  },

  fetchSubject(slug: string): Promise<SubjectRow | null> {
    return apiClient.get<SubjectRow | null>(`/curriculum/subjects/${encodeURIComponent(slug)}`);
  },

  listCourses(subjectId: string): Promise<CourseRow[]> {
    return apiClient.post<CourseRow[]>('/curriculum/courses/lookup', { subjectId });
  },

  listLevels(courseIds: string[]): Promise<CourseLevelRow[]> {
    if (courseIds.length === 0) return Promise.resolve([]);
    return apiClient.post<CourseLevelRow[]>('/curriculum/levels/lookup', { courseIds });
  },

  listSections(subjectId: string): Promise<LearningSectionRow[]> {
    if (!subjectId) return Promise.resolve([]);
    return apiClient.get<LearningSectionRow[]>('/curriculum/sections', { subjectId });
  },

  listUnits(levelIds: string[]): Promise<UnitRow[]> {
    if (levelIds.length === 0) return Promise.resolve([]);
    return apiClient.post<UnitRow[]>('/curriculum/units/lookup', { levelIds });
  },

  listNodes(unitIds: string[]): Promise<LearningNodeRow[]> {
    if (unitIds.length === 0) return Promise.resolve([]);
    return apiClient.post<LearningNodeRow[]>('/curriculum/nodes/lookup', { unitIds });
  },

  listLessons(lessonIds: string[]): Promise<LessonRow[]> {
    if (lessonIds.length === 0) return Promise.resolve([]);
    return apiClient.post<LessonRow[]>('/curriculum/lessons/lookup', { ids: lessonIds });
  },

  listLevelNodeIndex(): Promise<Array<{ subjectId: string; nodeId: string }>> {
    return apiClient.get<Array<{ subjectId: string; nodeId: string }>>(
      '/curriculum/level-node-index',
    );
  },

  listQuestionStats(lessonIds: string[]): Promise<LessonQuestionStatsRow[]> {
    if (lessonIds.length === 0) return Promise.resolve([]);
    return apiClient.post<LessonQuestionStatsRow[]>('/curriculum/lesson-stats/lookup', {
      ids: lessonIds,
    });
  },
};

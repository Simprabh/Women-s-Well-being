import fs from 'fs';
import path from 'path';
import type { LearningLesson, LearningModule } from '../../types/safestride.js';
import {
  validateLearningLessonDoc,
  validateLearningModuleDoc,
} from './learningValidation.js';

let cachedBundle: { modules: LearningModule[]; lessons: LearningLesson[] } | null = null;

export function loadBundledPreviewCurriculum(): {
  modules: LearningModule[];
  lessons: LearningLesson[];
} {
  if (cachedBundle) return cachedBundle;

  const baseDir = path.resolve(process.cwd(), 'etl', 'resources');
  const modulesPath = path.join(baseDir, 'learning_modules.json');
  const lessonsPath = path.join(baseDir, 'learning_lessons.json');

  const rawModules = JSON.parse(fs.readFileSync(modulesPath, 'utf-8')) as Array<
    Record<string, unknown>
  >;
  const rawLessons = JSON.parse(fs.readFileSync(lessonsPath, 'utf-8')) as Array<
    Record<string, unknown>
  >;

  const modules: LearningModule[] = [];
  for (const raw of rawModules) {
    const id = typeof raw.id === 'string' ? raw.id : '';
    const validated = validateLearningModuleDoc(id, raw, { requirePublishedVerified: false });
    if (validated) modules.push(validated);
  }

  const validModuleIds = new Set(modules.map((m) => m.id));
  const lessons: LearningLesson[] = [];
  for (const raw of rawLessons) {
    const id = typeof raw.id === 'string' ? raw.id : '';
    const validated = validateLearningLessonDoc(id, raw, { requirePublishedVerified: false });
    if (validated && validModuleIds.has(validated.module_id)) {
      lessons.push(validated);
    }
  }

  cachedBundle = { modules, lessons };
  return cachedBundle;
}

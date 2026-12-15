import { taigaFromEnv } from '../lib/taiga';
import { ReadyIssue } from './types';

const STORY_TYPES: Record<string, string> = {
  feature: 'Features',
  enhancement: 'Enhancements',
};
const STORY_SUFFIX = 'Design test cases';
const TASK_TAG = 'from-ready-for-qa-digest';

export interface TaigaResult {
  taskRefs: Map<string, number>;
  created: number;
  warning: string | null;
}

/**
 * Turns a milestone into the release epic subject: "2.21.0" → "Release 2.21".
 * @param milestone - Milestone title.
 * @returns The epic subject, or null if the milestone isn't a version.
 */
export function releaseEpicSubject(milestone: string): string | null {
  const match = milestone.trim().match(/^v?(\d+)\.(\d+)/);
  return match ? `Release ${match[1]}.${match[2]}` : null;
}

/**
 * Reads the GitHub issue number at the end of a task subject ("… #12451").
 * @param subject - Task subject.
 * @returns The issue number, or null.
 */
function issueNumberOf(subject: string): number | null {
  const match = subject.match(/#(\d+)\s*$/);
  return match ? Number(match[1]) : null;
}

/**
 * Builds the description of a new task.
 * @param issue - GitHub issue.
 * @returns The description in Markdown.
 */
function taskDescription(issue: ReadyIssue): string {
  return [
    `GitHub: ${issue.url}`,
    `Type: ${issue.type}`,
    `Milestone: ${issue.milestone}`,
    `Ready for QA since: ${issue.readySince.slice(0, 10)}`,
    '',
    '_Created by the Ready for QA daily digest._',
  ].join('\n');
}

/**
 * Makes sure every issue has its task in the release epic: finds the epic for
 * the milestone, the Features/Enhancements story for each issue type (creating
 * the story if it's missing) and a task ending in "#<number>", and creates the
 * tasks that are missing. With dryRun it only reads and says what it would do.
 * @param issues - Public issues of the digest.
 * @param milestone - Milestone of the digest.
 * @param dryRun - Don't create anything.
 * @returns The task ref for each issue URL, how many tasks were created and a
 *   warning for the Mattermost post, if any.
 */
export async function syncTaigaTasks(
  issues: ReadyIssue[],
  milestone: string,
  dryRun: boolean,
): Promise<TaigaResult> {
  const result: TaigaResult = { taskRefs: new Map(), created: 0, warning: null };
  if (issues.length === 0) return result;
  const epicSubject = releaseEpicSubject(milestone);
  if (!epicSubject) {
    result.warning = `Taiga: milestone ${milestone} isn't a version, no tasks created.`;
    return result;
  }

  const taiga = await taigaFromEnv();
  if (!taiga) {
    console.log('Taiga: TAIGA_* not set, skipping.');
    return result;
  }
  const epic = await taiga.findEpic(epicSubject);
  if (!epic) {
    result.warning = `Taiga: there's no "${epicSubject}" epic yet, no tasks created.`;
    return result;
  }

  const version = epicSubject.replace('Release ', '');
  const stories = await taiga.epicStories(epic.id);
  for (const [type, label] of Object.entries(STORY_TYPES)) {
    const ofType = issues.filter((i) => i.type.toLowerCase() === type);
    if (ofType.length === 0) continue;

    const prefix = `${label} ${version}:`.toLowerCase();
    let story = stories.find((s) => s.subject.toLowerCase().startsWith(prefix));
    const existing = new Map<number, number>();
    if (story) {
      for (const task of await taiga.storyTasks(story.id)) {
        const number = issueNumberOf(task.subject);
        if (number) existing.set(number, task.ref);
      }
    }

    for (const issue of ofType) {
      const ref = existing.get(issue.number);
      if (ref) {
        result.taskRefs.set(issue.url, ref);
        continue;
      }
      const subject = `${issue.title} #${issue.number}`;
      if (dryRun) {
        console.log(
          `Taiga (dry run): would create "${subject}" in ${label} ${version}`,
        );
        continue;
      }
      if (!story) {
        story = await taiga.createStoryInEpic(
          epic.id,
          `${label} ${version}: ${STORY_SUFFIX}`,
        );
        console.log(`Taiga: created story #${story.ref} ${story.subject}`);
      }
      const task = await taiga.createTask(story.id, subject, {
        description: taskDescription(issue),
        tags: [TASK_TAG],
      });
      console.log(`Taiga: created task #${task.ref} ${subject}`);
      result.taskRefs.set(issue.url, task.ref);
      result.created++;
    }
  }
  return result;
}

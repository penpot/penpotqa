export interface ReadyIssue {
  number: number;
  repo: string;
  title: string;
  url: string;
  type: string;
  milestone: string;
  readySince: string;
  isNew: boolean;
}

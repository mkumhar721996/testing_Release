export interface CommentView {
  id: string;
  author: string;
  /** ISO 8601 time the comment was written. */
  at: string;
  body: string;
}

export interface DefectRecord {
  id: string;
  key: string;
  title: string;
  status: string;
  product: string;
  severity: string;
  component: string;
  reporter: string;
  owner: string | null;
  created: string;
  environment: string | null;
  /** The name the signed-in viewer's comments are posted under. */
  viewer: string;
  comments: CommentView[];
}

import { invoke } from ".";

export type FeedbackKind = "bug" | "improvement" | "newFeature" | "idea";

export interface FeedbackArea {
  id: string;
  label: string;
}

export interface FeedbackDraft {
  kind: FeedbackKind;
  title: string;
  description: string;
  steps: string;
  /** Ids of the ticked areas. */
  areas: string[];
  /** What "Something else" means, when it is ticked. */
  otherArea: string;
}

export interface FeedbackReport {
  recipient: string;
  subject: string;
  text: string;
  url: string;
  /** False when the email holds only a note asking for the copied report. */
  fits: boolean;
}

export function listFeedbackAreas(): Promise<FeedbackArea[]> {
  return invoke<FeedbackArea[]>("list_feedback_areas");
}

export function previewFeedback(draft: FeedbackDraft): Promise<FeedbackReport> {
  return invoke<FeedbackReport>("preview_feedback", { draft });
}

/** Opens the last previewed report in the email app. */
export function sendFeedback(): Promise<void> {
  return invoke<void>("send_feedback");
}

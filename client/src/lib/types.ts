export interface Question {
  id: string;
  kind: "choice" | "spectrum";
  prompt: string;
  options: string[];
  left: string;
  right: string;
}

/** The index of a choice, or 0 to 4 along a spectrum. */
export type Answers = Record<string, number>;

export interface Result {
  animal_id: string;
  animal_name: string;
  title: string;
  description: string;
  strengths: string[];
  quirk: string;
  scene: string;
  type_code: string;
}

export interface Photo {
  mime_type: string;
  /** Base64, without the data-URL prefix. */
  data: string;
  /** For showing it back to the person. */
  url: string;
}

export interface Portrait {
  mime_type: string;
  data: string;
}

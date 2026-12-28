export interface SpeechToken {
  token: string;
  region: string;
}

// Module speech chỉ phụ thuộc interface này, nên có thể thay Azure bằng bản giả khi test.
export interface SpeechTokenProvider {
  issueToken(): Promise<SpeechToken>;
}

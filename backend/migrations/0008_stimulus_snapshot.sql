-- Additive, nullable metadata. Existing flattened prompt/image fields stay intact.
ALTER TABLE quiz_session_questions ADD COLUMN stimulus_json TEXT;
ALTER TABLE exam_session_questions ADD COLUMN stimulus_json TEXT;

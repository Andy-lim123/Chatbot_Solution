DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'knowledge_documents_active_version_fk'
      AND conrelid = 'knowledge_documents'::regclass
  ) THEN
    ALTER TABLE knowledge_documents
      ADD CONSTRAINT knowledge_documents_active_version_fk
      FOREIGN KEY (active_version_id) REFERENCES knowledge_versions(id) ON DELETE SET NULL;
  END IF;
END $$;

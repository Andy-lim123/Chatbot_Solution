
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','assigned','resolved')),
 ADD COLUMN IF NOT EXISTS assigned_to text;

-- Supabase broadcasts an empty refresh hint. Ticket data stays behind Express.
DO $$
BEGIN
 IF to_regnamespace('realtime') IS NOT NULL THEN
   REVOKE ALL ON sessions,messages,tickets,ticket_replies,admin_users,knowledge_documents,knowledge_versions,knowledge_vectors,knowledge_audit,knowledge_conflicts,ingestion_jobs FROM anon,authenticated;
   CREATE OR REPLACE FUNCTION public.support_changed() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
   BEGIN
     PERFORM realtime.send('{}'::jsonb,'changed','support-updates',false);
     RETURN NEW;
   END
   $fn$;
   CREATE TRIGGER support_ticket_changed AFTER INSERT OR UPDATE ON tickets FOR EACH ROW EXECUTE FUNCTION public.support_changed();
   CREATE TRIGGER support_reply_added AFTER INSERT ON ticket_replies FOR EACH ROW EXECUTE FUNCTION public.support_changed();
 END IF;
END $$;

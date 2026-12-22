-- Reconstruct the manual changes recorded in scripts/004_unify_schema.sql.
ALTER TABLE profiles RENAME last_activity_at TO last_activity_date;
ALTER TABLE profiles ADD status text, ADD birth_date date, ADD birth_time time, ADD birth_city text;
ALTER TABLE formations RENAME duration_hours TO duration_minutes;
ALTER TABLE formations RENAME order_index TO sort_order;
ALTER TABLE formations ADD short_description text;
ALTER TABLE modules RENAME order_index TO sort_order;
ALTER TABLE modules ADD slug text NOT NULL, ADD thumbnail_url text, DROP COLUMN xp_reward;
ALTER TABLE lessons RENAME order_index TO sort_order;
ALTER TABLE lessons RENAME video_duration TO duration_seconds;
ALTER TABLE lessons RENAME is_preview TO is_free;
ALTER TABLE lessons RENAME lesson_type TO content_type;
ALTER TABLE lessons DROP CONSTRAINT lessons_lesson_type_check,
 ADD CHECK(content_type IN ('video','audio','text','quiz','exercise')),
 ADD slug text, ADD transcript text, ADD resources jsonb;
ALTER TABLE enrollments ADD status text DEFAULT 'active';
ALTER TABLE user_progress RENAME last_position TO last_position_seconds;
ALTER TABLE user_progress DROP COLUMN formation_id, ADD watched_seconds integer DEFAULT 0,
 ADD status text DEFAULT 'not_started', ADD started_at timestamptz;

-- Relations otherwise only described by the hybrid seed and the legacy schema.
-- Hosted Supabase links a reflection to auth.users, without an embedded profiles relationship.
CREATE TABLE reflections(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,lesson_id uuid REFERENCES lessons,content text,is_public boolean,created_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT now());
CREATE TABLE reflection_reactions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),reflection_id uuid REFERENCES reflections,user_id uuid REFERENCES profiles,reaction_type text,created_at timestamptz DEFAULT now());
CREATE TABLE mentors(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid REFERENCES profiles,is_active boolean,name text,title text,bio text,avatar_url text,specialties text[],calendar_link text,created_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT now(),session_duration_minutes integer,session_price numeric);
CREATE TABLE mentor_availability(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),mentor_id uuid REFERENCES mentors,day_of_week integer,start_time time,end_time time,is_active boolean);
CREATE TABLE mentor_blocked_dates(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),mentor_id uuid REFERENCES mentors,blocked_date date);
CREATE TABLE mentorship_sessions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),mentor_id uuid REFERENCES mentors,user_id uuid REFERENCES profiles,scheduled_at timestamptz,duration_minutes integer,status text,user_notes text,meeting_link text,notes text,payment_reference text,cancelled_by uuid,cancelled_reason text,updated_at timestamptz DEFAULT now(),created_at timestamptz DEFAULT now());
ALTER TABLE mentorship_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY sessions_own ON mentorship_sessions FOR SELECT USING(user_id = auth.uid());

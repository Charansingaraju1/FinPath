-- V4: Persist onboarding step 5 problem discovery fields safely without altering earlier migrations

ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS experienced_problems TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS noticed_problems TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS target_customer_group VARCHAR(255);
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS realistic_solution TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS spoken_with_customers BOOLEAN DEFAULT FALSE;

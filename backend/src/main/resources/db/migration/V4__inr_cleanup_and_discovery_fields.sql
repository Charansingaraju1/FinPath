-- V4: Normalize UTF-8 INR symbol in opportunities and persist onboarding problem discovery fields

UPDATE opportunities SET pricing_model = REPLACE(pricing_model, 'â‚¹', '₹') WHERE pricing_model LIKE '%â‚¹%';
UPDATE opportunities SET description = REPLACE(description, 'â‚¹', '₹') WHERE description LIKE '%â‚¹%';
UPDATE opportunities SET potential_solution = REPLACE(potential_solution, 'â‚¹', '₹') WHERE potential_solution LIKE '%â‚¹%';

ALTER TABLE user_profiles ADD COLUMN experienced_problems TEXT;
ALTER TABLE user_profiles ADD COLUMN noticed_problems TEXT;
ALTER TABLE user_profiles ADD COLUMN target_customer_group VARCHAR(255);
ALTER TABLE user_profiles ADD COLUMN realistic_solution TEXT;
ALTER TABLE user_profiles ADD COLUMN spoken_with_customers BOOLEAN DEFAULT FALSE;

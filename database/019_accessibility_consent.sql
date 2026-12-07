-- Records when a traveler agreed to share their accessibility needs (Law 09-08 consent)
ALTER TABLE accessibility_profiles
  ADD COLUMN IF NOT EXISTS consent_given_at TIMESTAMP;

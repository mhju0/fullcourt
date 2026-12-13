-- Synthetic templates for the two private-schema transaction suites only.
-- Load after ci-integrity-bootstrap.sql in an empty disposable database.
insert into teams (id, abbreviation, name, city, conference, latitude, longitude) values
  (5, 'POR', 'Portland', 'Portland', 'West', 45.53, -122.67),
  (6, 'SAC', 'Sacramento', 'Sacramento', 'West', 38.58, -121.5);
insert into games (id, external_id, date, season, home_team_id, away_team_id, home_score, away_score, status)
  values (1, '0028801021', '1989-04-23', '1988-89', 5, 6, 110, 100, 'final');
insert into fatigue_scores values
  (1, 1, 5, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, false, null, false, 0, false, false, false, now());
alter table predictions add column spread_covered boolean;
insert into predictions (id, game_id, predicted_advantage_team_id, rest_advantage_differential)
  values (1, 1, 5, 2);
create table playoff_series (
  id integer primary key, external_series_key text, conference text, seed_diff integer, computed_at timestamp
);
insert into playoff_series values (265, '2002-03_NOP-PHI', null, 2, now());
create table playoff_series_predictions (
  id integer primary key, series_id integer, external_series_key text, probability numeric
);
insert into playoff_series_predictions values (1, 265, '2002-03_NOP-PHI', 0.6);

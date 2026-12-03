-- Shared, read-only exercise catalogue copied from Ascend (supabase/data/exercises.json, embedded below).
create type public.muscle as enum ('chest','upper_back','lats','traps','front_delts','side_delts','rear_delts','biceps','triceps','forearms','abs','lower_back','glutes','quads','hamstrings','adductors','calves','tibialis');

create table public.exercise (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,
  movement_pattern text not null,
  length_bias text check (length_bias in ('lengthened','mid','shortened','none')),
  region text,
  fatigue_cost smallint check (fatigue_cost between 1 and 5),
  is_timed bool not null default false,
  unilateral bool not null default false
);

create table public.exercise_muscle (
  exercise_id uuid not null references public.exercise on delete cascade,
  muscle public.muscle not null,
  role text not null check (role in ('direct','indirect')),
  primary key (exercise_id, muscle)
);

alter table public.exercise enable row level security;
alter table public.exercise_muscle enable row level security;
create policy "signed-in users read the catalogue" on public.exercise for select to authenticated using (true);
create policy "signed-in users read the catalogue" on public.exercise_muscle for select to authenticated using (true);

-- The cloud project has auto API grants off, so grants are explicit here; nobody writes the catalogue through the API.
revoke all on public.exercise, public.exercise_muscle from public, anon, authenticated;
grant select on public.exercise, public.exercise_muscle to authenticated;

with src as (
  select e from jsonb_array_elements($json$
[
  {
    "name": "Bench Press",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "indirect"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Dumbbell Bench Press",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "indirect"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Push Ups",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "indirect"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      },
      {
        "muscle": "abs",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Incline Dumbbell Bench Press",
    "aliases": [],
    "movement_pattern": "incline_press",
    "length_bias": "mid",
    "region": "upper chest",
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "indirect"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Incline Machine Bench Press",
    "aliases": [],
    "movement_pattern": "incline_press",
    "length_bias": "mid",
    "region": "upper chest",
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "indirect"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Dips",
    "aliases": [],
    "movement_pattern": "dip",
    "length_bias": "lengthened",
    "region": "lower chest",
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Machine Chest Fly",
    "aliases": [],
    "movement_pattern": "chest_fly",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Low to High Cable Fly",
    "aliases": [],
    "movement_pattern": "chest_fly",
    "length_bias": "mid",
    "region": "upper chest",
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "High to Low Cable Fly",
    "aliases": [],
    "movement_pattern": "chest_fly",
    "length_bias": "mid",
    "region": "lower chest",
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Cable Upper Chest Front raise",
    "aliases": [],
    "movement_pattern": "shoulder_flexion",
    "length_bias": "mid",
    "region": "upper chest",
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Lat Pulldown",
    "aliases": [
      "Neutral Grip Lat Pulldown",
      "Reverse Grip Lat Pulldown"
    ],
    "movement_pattern": "vertical_pull",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "indirect"
      },
      {
        "muscle": "biceps",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "One Arm Pulldown",
    "aliases": [],
    "movement_pattern": "vertical_pull",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "indirect"
      },
      {
        "muscle": "biceps",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Pull Ups",
    "aliases": [
      "Neutral Grip Pull Ups"
    ],
    "movement_pattern": "vertical_pull",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "indirect"
      },
      {
        "muscle": "biceps",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Dumbbell Pullover",
    "aliases": [],
    "movement_pattern": "shoulder_extension",
    "length_bias": "lengthened",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "chest",
        "role": "indirect"
      },
      {
        "muscle": "triceps",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Chest Supported Wide Row",
    "aliases": [],
    "movement_pattern": "horizontal_row",
    "length_bias": "mid",
    "region": "upper back",
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "upper_back",
        "role": "direct"
      },
      {
        "muscle": "lats",
        "role": "indirect"
      },
      {
        "muscle": "rear_delts",
        "role": "indirect"
      },
      {
        "muscle": "biceps",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Chest Supported T Bar Row",
    "aliases": [],
    "movement_pattern": "horizontal_row",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "upper_back",
        "role": "direct"
      },
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "rear_delts",
        "role": "indirect"
      },
      {
        "muscle": "biceps",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Machine Row",
    "aliases": [
      "Close Grip Machine Row"
    ],
    "movement_pattern": "horizontal_row",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "upper_back",
        "role": "direct"
      },
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "rear_delts",
        "role": "indirect"
      },
      {
        "muscle": "biceps",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Dumbbell Row",
    "aliases": [],
    "movement_pattern": "horizontal_row",
    "length_bias": "lengthened",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "direct"
      },
      {
        "muscle": "rear_delts",
        "role": "indirect"
      },
      {
        "muscle": "biceps",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "One Arm Seated Cable Row",
    "aliases": [],
    "movement_pattern": "horizontal_row",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "direct"
      },
      {
        "muscle": "rear_delts",
        "role": "indirect"
      },
      {
        "muscle": "biceps",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Smith Machine Bent Over Row",
    "aliases": [],
    "movement_pattern": "horizontal_row",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "upper_back",
        "role": "direct"
      },
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "rear_delts",
        "role": "indirect"
      },
      {
        "muscle": "biceps",
        "role": "indirect"
      },
      {
        "muscle": "lower_back",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Inverted Row",
    "aliases": [],
    "movement_pattern": "horizontal_row",
    "length_bias": "mid",
    "region": "upper back",
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "upper_back",
        "role": "direct"
      },
      {
        "muscle": "lats",
        "role": "indirect"
      },
      {
        "muscle": "rear_delts",
        "role": "indirect"
      },
      {
        "muscle": "biceps",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Kelso Shrugs",
    "aliases": [],
    "movement_pattern": "scapular_retraction",
    "length_bias": "shortened",
    "region": "mid traps",
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "upper_back",
        "role": "direct"
      },
      {
        "muscle": "traps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Shrug",
    "aliases": [],
    "movement_pattern": "shrug",
    "length_bias": "mid",
    "region": "upper traps",
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "traps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Cable Lateral Raise",
    "aliases": [],
    "movement_pattern": "shoulder_abduction",
    "length_bias": "lengthened",
    "region": "lateral",
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "side_delts",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Dumbbell Lateral Raise",
    "aliases": [],
    "movement_pattern": "shoulder_abduction",
    "length_bias": "shortened",
    "region": "lateral",
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "side_delts",
        "role": "direct"
      }
    ]
  },
  {
    "name": "keenan flap",
    "aliases": [],
    "movement_pattern": "shoulder_abduction",
    "length_bias": "mid",
    "region": "frontal plane",
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "side_delts",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Saggital Flaps",
    "aliases": [],
    "movement_pattern": "shoulder_flexion",
    "length_bias": "mid",
    "region": "sagittal plane",
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "side_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Cable Front Raise",
    "aliases": [],
    "movement_pattern": "shoulder_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Dumbbell Front Raise",
    "aliases": [],
    "movement_pattern": "shoulder_flexion",
    "length_bias": "shortened",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Iso-Lateral Shoulder Press",
    "aliases": [],
    "movement_pattern": "vertical_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "side_delts",
        "role": "indirect"
      },
      {
        "muscle": "triceps",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Machine Shoulder Press",
    "aliases": [],
    "movement_pattern": "vertical_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "side_delts",
        "role": "indirect"
      },
      {
        "muscle": "triceps",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Seated Dumbbell Shoulder Press",
    "aliases": [],
    "movement_pattern": "vertical_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "side_delts",
        "role": "indirect"
      },
      {
        "muscle": "triceps",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Reverse Pec Deck",
    "aliases": [
      "Machine Reverse Fly"
    ],
    "movement_pattern": "rear_delt_fly",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "rear_delts",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "One Arm Cable Reverse Fly",
    "aliases": [],
    "movement_pattern": "rear_delt_fly",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "rear_delts",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Incline Dumbbell Curl",
    "aliases": [
      "Recline curls",
      "Externally Rotated Recline curls"
    ],
    "movement_pattern": "elbow_flexion",
    "length_bias": "lengthened",
    "region": "long head",
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "biceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Internally Rotated Recline curls",
    "aliases": [],
    "movement_pattern": "elbow_flexion",
    "length_bias": "lengthened",
    "region": "brachialis",
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Dumbbell Curl",
    "aliases": [
      "Seated Dumbbell Curl"
    ],
    "movement_pattern": "elbow_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Preacher Curl",
    "aliases": [
      "EZ Bar Preacher Curl"
    ],
    "movement_pattern": "elbow_flexion",
    "length_bias": "lengthened",
    "region": "short head",
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "One Arm Dumbbell Preacher Curl",
    "aliases": [],
    "movement_pattern": "elbow_flexion",
    "length_bias": "lengthened",
    "region": "short head",
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Hammer Curl",
    "aliases": [
      "Cable Hammer Curl",
      "Seated Hammer Curl"
    ],
    "movement_pattern": "elbow_flexion",
    "length_bias": "mid",
    "region": "brachialis",
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Cable Reverse Curls",
    "aliases": [],
    "movement_pattern": "elbow_flexion",
    "length_bias": "mid",
    "region": "brachioradialis",
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "forearms",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Bicep Supination",
    "aliases": [],
    "movement_pattern": "supination",
    "length_bias": "none",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Overhead Cable Triceps Extension",
    "aliases": [],
    "movement_pattern": "elbow_extension",
    "length_bias": "lengthened",
    "region": "long head",
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Tricep Pushdown",
    "aliases": [
      "Tricep Rope Pushdown"
    ],
    "movement_pattern": "elbow_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Single Arm Tricep Pushdown",
    "aliases": [],
    "movement_pattern": "elbow_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Cable Kickback",
    "aliases": [],
    "movement_pattern": "elbow_extension",
    "length_bias": "shortened",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "JM Press",
    "aliases": [],
    "movement_pattern": "elbow_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "chest",
        "role": "indirect"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Bodyweight Tricep Extension",
    "aliases": [],
    "movement_pattern": "elbow_extension",
    "length_bias": "lengthened",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "abs",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Wrist Curl",
    "aliases": [
      "Cable Wrist Curl"
    ],
    "movement_pattern": "wrist_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "forearms",
        "role": "direct"
      }
    ]
  },
  {
    "name": "One Arm Cable Wrist Curl",
    "aliases": [],
    "movement_pattern": "wrist_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "forearms",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Reverse Wrist Curl",
    "aliases": [],
    "movement_pattern": "wrist_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "forearms",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Hand Grippers",
    "aliases": [],
    "movement_pattern": "grip_squeeze",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "forearms",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Dead Hang",
    "aliases": [
      "Thick-Grip Hold",
      "Dead Hang / Thick-Grip Hold"
    ],
    "movement_pattern": "grip_hold",
    "length_bias": "none",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": true,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "forearms",
        "role": "direct"
      },
      {
        "muscle": "lats",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "AW Pronation",
    "aliases": [],
    "movement_pattern": "pronation",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "forearms",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "AW Cupping",
    "aliases": [],
    "movement_pattern": "wrist_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "forearms",
        "role": "direct"
      }
    ]
  },
  {
    "name": "AW Rising",
    "aliases": [],
    "movement_pattern": "radial_deviation",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "forearms",
        "role": "direct"
      }
    ]
  },
  {
    "name": "AW Side Pressure",
    "aliases": [],
    "movement_pattern": "side_pressure",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "chest",
        "role": "indirect"
      },
      {
        "muscle": "lats",
        "role": "indirect"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      },
      {
        "muscle": "biceps",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Squat",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "lengthened",
    "region": null,
    "fatigue_cost": 5,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "indirect"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Bodyweight Squat",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "indirect"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Hack Squat",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "lengthened",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "indirect"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Pendulum Squat",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "lengthened",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "indirect"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Sled Leg Press",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "indirect"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Sissy Squat",
    "aliases": [],
    "movement_pattern": "knee_extension",
    "length_bias": "lengthened",
    "region": "rectus femoris",
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Leg Extension",
    "aliases": [],
    "movement_pattern": "knee_extension",
    "length_bias": "shortened",
    "region": "rectus femoris",
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Single Leg Extension",
    "aliases": [],
    "movement_pattern": "knee_extension",
    "length_bias": "shortened",
    "region": "rectus femoris",
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Lying Leg Curl",
    "aliases": [],
    "movement_pattern": "knee_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "hamstrings",
        "role": "direct"
      },
      {
        "muscle": "calves",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Single Leg Lying Leg Curl",
    "aliases": [],
    "movement_pattern": "knee_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "hamstrings",
        "role": "direct"
      },
      {
        "muscle": "calves",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Standing Leg Curl",
    "aliases": [],
    "movement_pattern": "knee_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "hamstrings",
        "role": "direct"
      },
      {
        "muscle": "calves",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Nordic Hamstring Curl",
    "aliases": [],
    "movement_pattern": "knee_flexion",
    "length_bias": "lengthened",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "hamstrings",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Deadlift",
    "aliases": [],
    "movement_pattern": "hinge",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 5,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "direct"
      },
      {
        "muscle": "lower_back",
        "role": "indirect"
      },
      {
        "muscle": "quads",
        "role": "indirect"
      },
      {
        "muscle": "upper_back",
        "role": "indirect"
      },
      {
        "muscle": "traps",
        "role": "indirect"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Dumbbell Deadlift",
    "aliases": [],
    "movement_pattern": "hinge",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "direct"
      },
      {
        "muscle": "lower_back",
        "role": "indirect"
      },
      {
        "muscle": "quads",
        "role": "indirect"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Romanian Deadlift",
    "aliases": [
      "RDL"
    ],
    "movement_pattern": "hinge",
    "length_bias": "lengthened",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "hamstrings",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "lower_back",
        "role": "indirect"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Stiff Leg Deadlift",
    "aliases": [],
    "movement_pattern": "hinge",
    "length_bias": "lengthened",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "hamstrings",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "lower_back",
        "role": "indirect"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Dumbbell SLDL",
    "aliases": [
      "Dumbell SLDL's"
    ],
    "movement_pattern": "hinge",
    "length_bias": "lengthened",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "hamstrings",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "lower_back",
        "role": "indirect"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Back Extension",
    "aliases": [],
    "movement_pattern": "hinge",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "direct"
      },
      {
        "muscle": "lower_back",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Hamstring Cable Back extension",
    "aliases": [],
    "movement_pattern": "hinge",
    "length_bias": "lengthened",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "hamstrings",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "lower_back",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Erector Cable Back extension",
    "aliases": [],
    "movement_pattern": "spinal_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lower_back",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Machine Hip Thrust",
    "aliases": [],
    "movement_pattern": "hip_extension",
    "length_bias": "shortened",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Machine Calf Raise",
    "aliases": [],
    "movement_pattern": "calf_raise",
    "length_bias": "mid",
    "region": "gastrocnemius",
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "calves",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Sled Press Calf Raise",
    "aliases": [],
    "movement_pattern": "calf_raise",
    "length_bias": "mid",
    "region": "gastrocnemius",
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "calves",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Single Leg Seated Calf Raise",
    "aliases": [],
    "movement_pattern": "calf_raise",
    "length_bias": "mid",
    "region": "soleus",
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "calves",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Tibialis Raise",
    "aliases": [],
    "movement_pattern": "ankle_dorsiflexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "tibialis",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Cable Crunch",
    "aliases": [
      "Standing Cable Crunch"
    ],
    "movement_pattern": "spinal_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Crunches",
    "aliases": [],
    "movement_pattern": "spinal_flexion",
    "length_bias": "shortened",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Decline Crunch",
    "aliases": [],
    "movement_pattern": "spinal_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Kitty Curls",
    "aliases": [],
    "movement_pattern": "wrist_flexion",
    "length_bias": "none",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "forearms",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Dragon Flag",
    "aliases": [],
    "movement_pattern": "anti_extension",
    "length_bias": "lengthened",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Cable Side Bend",
    "aliases": [],
    "movement_pattern": "lateral_flexion",
    "length_bias": "mid",
    "region": "obliques",
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Advanced tuck front lever",
    "aliases": [],
    "movement_pattern": "shoulder_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "abs",
        "role": "direct"
      },
      {
        "muscle": "chest",
        "role": "indirect"
      },
      {
        "muscle": "triceps",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Alternating dumbbell bench press",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Alternating dumbbell curl",
    "aliases": [],
    "movement_pattern": "elbow_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Alternating dumbbell front raise",
    "aliases": [],
    "movement_pattern": "shoulder_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Alternating dumbbell shoulder press",
    "aliases": [],
    "movement_pattern": "vertical_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "side_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Archer pull-up",
    "aliases": [],
    "movement_pattern": "vertical_pull",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Archer push-up",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Arnold press",
    "aliases": [],
    "movement_pattern": "vertical_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "side_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Barbell Bulgarian split squat",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Barbell curl",
    "aliases": [],
    "movement_pattern": "elbow_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Barbell drag curl",
    "aliases": [],
    "movement_pattern": "elbow_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Barbell floor press",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Barbell front raise",
    "aliases": [],
    "movement_pattern": "shoulder_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Barbell glute bridge",
    "aliases": [],
    "movement_pattern": "hip_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Barbell hack squat",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Barbell hip thrust",
    "aliases": [],
    "movement_pattern": "hip_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Barbell lunge",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Barbell overhead triceps extension",
    "aliases": [],
    "movement_pattern": "elbow_extension",
    "length_bias": "lengthened",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Barbell pullover",
    "aliases": [],
    "movement_pattern": "shoulder_extension",
    "length_bias": "lengthened",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "chest",
        "role": "indirect"
      },
      {
        "muscle": "triceps",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Barbell rear delt row",
    "aliases": [],
    "movement_pattern": "horizontal_row",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "rear_delts",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Barbell reverse curl",
    "aliases": [],
    "movement_pattern": "elbow_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Barbell reverse lunge",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Barbell rollout",
    "aliases": [],
    "movement_pattern": "spinal_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      },
      {
        "muscle": "lats",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Barbell row",
    "aliases": [],
    "movement_pattern": "horizontal_row",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "rear_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Barbell split squat",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Barbell step-up",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Barbell thruster",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Barbell upright row",
    "aliases": [],
    "movement_pattern": "shoulder_abduction",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "side_delts",
        "role": "direct"
      },
      {
        "muscle": "traps",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Barbell walking lunge",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Bayesian cable curl",
    "aliases": [],
    "movement_pattern": "elbow_flexion",
    "length_bias": "lengthened",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Behind-the-back barbell shrug",
    "aliases": [],
    "movement_pattern": "shrug",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "traps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Behind-the-back barbell wrist curl",
    "aliases": [],
    "movement_pattern": "wrist_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "forearms",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Behind-the-back cable lateral raise",
    "aliases": [],
    "movement_pattern": "shoulder_abduction",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "side_delts",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Behind-the-neck lat pulldown",
    "aliases": [],
    "movement_pattern": "vertical_pull",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Behind-the-neck press",
    "aliases": [],
    "movement_pattern": "vertical_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "side_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Behind-the-neck pull-up",
    "aliases": [],
    "movement_pattern": "vertical_pull",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Bench dip",
    "aliases": [],
    "movement_pattern": "dip",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Bench reverse hyperextension",
    "aliases": [],
    "movement_pattern": "hip_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Bent-over dumbbell reverse fly",
    "aliases": [],
    "movement_pattern": "rear_delt_fly",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "rear_delts",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Bent-over dumbbell row",
    "aliases": [],
    "movement_pattern": "horizontal_row",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "rear_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Bicycle crunch",
    "aliases": [],
    "movement_pattern": "spinal_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Bird dog",
    "aliases": [],
    "movement_pattern": "spinal_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lower_back",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Bodyweight bicep curl",
    "aliases": [],
    "movement_pattern": "elbow_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Bodyweight Bulgarian split squat",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Bodyweight calf raise",
    "aliases": [],
    "movement_pattern": "calf_raise",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "calves",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Bodyweight lateral lunge",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Bodyweight lunge",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Bodyweight reverse lunge",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Bodyweight single-leg Romanian deadlift",
    "aliases": [],
    "movement_pattern": "hinge",
    "length_bias": "lengthened",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "direct"
      },
      {
        "muscle": "lower_back",
        "role": "indirect"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Bodyweight split squat",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Bodyweight step-up",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Bodyweight walking lunge",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Box squat",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Bradford press",
    "aliases": [],
    "movement_pattern": "vertical_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "side_delts",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Cable chest press",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Cable crossover",
    "aliases": [],
    "movement_pattern": "chest_fly",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Cable curl",
    "aliases": [],
    "movement_pattern": "elbow_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Cable external rotation",
    "aliases": [],
    "movement_pattern": "external_rotation",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "rear_delts",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Cable face pull",
    "aliases": [],
    "movement_pattern": "rear_delt_fly",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "rear_delts",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Cable glute kickback",
    "aliases": [],
    "movement_pattern": "hip_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Cable high row",
    "aliases": [],
    "movement_pattern": "horizontal_row",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "rear_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Cable hip abduction",
    "aliases": [],
    "movement_pattern": "hip_abduction",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Cable hip adduction",
    "aliases": [],
    "movement_pattern": "hip_adduction",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "adductors",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Cable oblique crunch",
    "aliases": [],
    "movement_pattern": "spinal_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Cable Pallof press",
    "aliases": [],
    "movement_pattern": "trunk_rotation",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Cable preacher curl",
    "aliases": [],
    "movement_pattern": "elbow_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Cable pull-through",
    "aliases": [],
    "movement_pattern": "hip_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Cable rear delt row",
    "aliases": [],
    "movement_pattern": "horizontal_row",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "rear_delts",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Cable reverse fly",
    "aliases": [],
    "movement_pattern": "rear_delt_fly",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "rear_delts",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Cable reverse wrist curl",
    "aliases": [],
    "movement_pattern": "wrist_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "forearms",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Cable Romanian deadlift",
    "aliases": [],
    "movement_pattern": "hinge",
    "length_bias": "lengthened",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "direct"
      },
      {
        "muscle": "lower_back",
        "role": "indirect"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Cable rope pullover",
    "aliases": [],
    "movement_pattern": "shoulder_extension",
    "length_bias": "lengthened",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "chest",
        "role": "indirect"
      },
      {
        "muscle": "triceps",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Cable shoulder press",
    "aliases": [],
    "movement_pattern": "vertical_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "side_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Cable shrug",
    "aliases": [],
    "movement_pattern": "shrug",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "traps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Cable trunk rotation",
    "aliases": [],
    "movement_pattern": "trunk_rotation",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Cable upright row",
    "aliases": [],
    "movement_pattern": "shoulder_abduction",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "side_delts",
        "role": "direct"
      },
      {
        "muscle": "traps",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Cable woodchopper",
    "aliases": [],
    "movement_pattern": "trunk_rotation",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Cable Y raise",
    "aliases": [],
    "movement_pattern": "shoulder_abduction",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "side_delts",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Chest-supported dumbbell reverse fly",
    "aliases": [],
    "movement_pattern": "rear_delt_fly",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "rear_delts",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Chest-supported dumbbell row",
    "aliases": [],
    "movement_pattern": "horizontal_row",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "rear_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Chin-up",
    "aliases": [],
    "movement_pattern": "vertical_pull",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Clamshell",
    "aliases": [],
    "movement_pattern": "hip_abduction",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Clap push-up",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Clean and jerk",
    "aliases": [],
    "movement_pattern": "hip_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 5,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "traps",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Close-grip barbell curl",
    "aliases": [],
    "movement_pattern": "elbow_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Close-grip bench press",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Close-grip push-up",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Commando pull-up",
    "aliases": [],
    "movement_pattern": "vertical_pull",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "abs",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Concentration curl",
    "aliases": [],
    "movement_pattern": "elbow_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Copenhagen plank",
    "aliases": [],
    "movement_pattern": "hip_adduction",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": true,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "adductors",
        "role": "direct"
      },
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Cossack squat",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Cross-body cable triceps extension",
    "aliases": [],
    "movement_pattern": "elbow_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Cross-body crunch",
    "aliases": [],
    "movement_pattern": "spinal_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Cross-body hammer curl",
    "aliases": [],
    "movement_pattern": "elbow_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Cuban press",
    "aliases": [],
    "movement_pattern": "vertical_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "rear_delts",
        "role": "direct"
      },
      {
        "muscle": "side_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Curtsy lunge",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Dead bug",
    "aliases": [],
    "movement_pattern": "spinal_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Decline bench cable fly",
    "aliases": [],
    "movement_pattern": "chest_fly",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Decline bench press",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Decline dumbbell bench press",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Decline dumbbell fly",
    "aliases": [],
    "movement_pattern": "chest_fly",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Decline push-up",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Decline reverse crunch",
    "aliases": [],
    "movement_pattern": "spinal_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Decline sit-up",
    "aliases": [],
    "movement_pattern": "spinal_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Decline skull crusher",
    "aliases": [],
    "movement_pattern": "elbow_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Deficit deadlift",
    "aliases": [],
    "movement_pattern": "hinge",
    "length_bias": "lengthened",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "lower_back",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Diamond push-up",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Dive bomber push-up",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Donkey kick",
    "aliases": [],
    "movement_pattern": "hip_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Dumbbell Bulgarian split squat",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Dumbbell calf raise",
    "aliases": [],
    "movement_pattern": "calf_raise",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "calves",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Dumbbell clean and press",
    "aliases": [],
    "movement_pattern": "vertical_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "side_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Dumbbell curtsy lunge",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Dumbbell floor press",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Dumbbell fly",
    "aliases": [],
    "movement_pattern": "chest_fly",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Dumbbell hip thrust",
    "aliases": [],
    "movement_pattern": "hip_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Dumbbell kickback",
    "aliases": [],
    "movement_pattern": "elbow_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Dumbbell lateral lunge",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Dumbbell leg curl",
    "aliases": [],
    "movement_pattern": "knee_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "hamstrings",
        "role": "direct"
      },
      {
        "muscle": "calves",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Dumbbell lunge",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Dumbbell preacher curl",
    "aliases": [],
    "movement_pattern": "elbow_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Dumbbell pronation",
    "aliases": [],
    "movement_pattern": "pronation",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "forearms",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Dumbbell push press",
    "aliases": [],
    "movement_pattern": "vertical_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "side_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Dumbbell rear delt row",
    "aliases": [],
    "movement_pattern": "horizontal_row",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "rear_delts",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Dumbbell reverse curl",
    "aliases": [],
    "movement_pattern": "elbow_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Dumbbell reverse lunge",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Dumbbell reverse wrist curl",
    "aliases": [],
    "movement_pattern": "wrist_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "forearms",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Dumbbell Romanian deadlift",
    "aliases": [],
    "movement_pattern": "hinge",
    "length_bias": "lengthened",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "direct"
      },
      {
        "muscle": "lower_back",
        "role": "indirect"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Dumbbell scaption raise",
    "aliases": [],
    "movement_pattern": "shoulder_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "side_delts",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Dumbbell shrug",
    "aliases": [],
    "movement_pattern": "shrug",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "traps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Dumbbell side bend",
    "aliases": [],
    "movement_pattern": "lateral_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Dumbbell skull crusher",
    "aliases": [],
    "movement_pattern": "elbow_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Dumbbell split squat",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Dumbbell squat",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Dumbbell squeeze press",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Dumbbell step-up",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Dumbbell sumo squat",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Dumbbell supination",
    "aliases": [],
    "movement_pattern": "supination",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "forearms",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Dumbbell thruster",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Dumbbell tibialis raise",
    "aliases": [],
    "movement_pattern": "ankle_dorsiflexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "tibialis",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Dumbbell upright row",
    "aliases": [],
    "movement_pattern": "shoulder_abduction",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "side_delts",
        "role": "direct"
      },
      {
        "muscle": "traps",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Dumbbell walking lunge",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Dumbbell woodchopper",
    "aliases": [],
    "movement_pattern": "trunk_rotation",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Dumbbell wrist curl",
    "aliases": [],
    "movement_pattern": "wrist_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "forearms",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Dumbbell Z press",
    "aliases": [],
    "movement_pattern": "vertical_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "side_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Elevated pike push-up",
    "aliases": [],
    "movement_pattern": "shoulder_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Farmer's carry",
    "aliases": [],
    "movement_pattern": "shrug",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "traps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "direct"
      },
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Feet-elevated inverted row",
    "aliases": [],
    "movement_pattern": "horizontal_row",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "rear_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Fire hydrant",
    "aliases": [],
    "movement_pattern": "hip_abduction",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Flat bench cable fly",
    "aliases": [],
    "movement_pattern": "chest_fly",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Frog pump",
    "aliases": [],
    "movement_pattern": "hip_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Front lever",
    "aliases": [],
    "movement_pattern": "shoulder_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "abs",
        "role": "direct"
      },
      {
        "muscle": "chest",
        "role": "indirect"
      },
      {
        "muscle": "triceps",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Front lever raise",
    "aliases": [],
    "movement_pattern": "shoulder_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "abs",
        "role": "direct"
      },
      {
        "muscle": "chest",
        "role": "indirect"
      },
      {
        "muscle": "triceps",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Front squat",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Glute bridge",
    "aliases": [],
    "movement_pattern": "hip_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Goblet squat",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Good morning",
    "aliases": [],
    "movement_pattern": "hinge",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "lower_back",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Gorilla row",
    "aliases": [],
    "movement_pattern": "horizontal_row",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "rear_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Guillotine press",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Hammer preacher curl",
    "aliases": [],
    "movement_pattern": "elbow_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Hang power clean",
    "aliases": [],
    "movement_pattern": "hip_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 5,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "traps",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Hang power snatch",
    "aliases": [],
    "movement_pattern": "hip_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 5,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "traps",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Hanging knee raise",
    "aliases": [],
    "movement_pattern": "spinal_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Hanging L-sit",
    "aliases": [],
    "movement_pattern": "spinal_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": true,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Hanging leg raise",
    "aliases": [],
    "movement_pattern": "spinal_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Hanging oblique knee raise",
    "aliases": [],
    "movement_pattern": "spinal_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Hanging windshield wiper",
    "aliases": [],
    "movement_pattern": "trunk_rotation",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Heel touch",
    "aliases": [],
    "movement_pattern": "lateral_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Heel walk",
    "aliases": [],
    "movement_pattern": "ankle_dorsiflexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 1,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "tibialis",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Heels-elevated goblet squat",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "High cable external rotation",
    "aliases": [],
    "movement_pattern": "external_rotation",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "rear_delts",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Hindu push-up",
    "aliases": [],
    "movement_pattern": "shoulder_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "lower_back",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Hollow body hold",
    "aliases": [],
    "movement_pattern": "spinal_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": true,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Incline bench cable fly",
    "aliases": [],
    "movement_pattern": "chest_fly",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Incline bench press",
    "aliases": [],
    "movement_pattern": "incline_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Incline cable chest press",
    "aliases": [],
    "movement_pattern": "incline_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Incline dumbbell fly",
    "aliases": [],
    "movement_pattern": "chest_fly",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Incline dumbbell front raise",
    "aliases": [],
    "movement_pattern": "shoulder_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Incline dumbbell shrug",
    "aliases": [],
    "movement_pattern": "shrug",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "traps",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Incline dumbbell squeeze press",
    "aliases": [],
    "movement_pattern": "incline_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Incline dumbbell Y raise",
    "aliases": [],
    "movement_pattern": "shoulder_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "side_delts",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Incline hammer curl",
    "aliases": [],
    "movement_pattern": "elbow_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Incline push-up",
    "aliases": [],
    "movement_pattern": "incline_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Incline skull crusher",
    "aliases": [],
    "movement_pattern": "elbow_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Jump lunge",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "calves",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Jump squat",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "calves",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Knee push-up",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "L-sit hold",
    "aliases": [],
    "movement_pattern": "spinal_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": true,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "L-sit pull-up",
    "aliases": [],
    "movement_pattern": "vertical_pull",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "abs",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Leaning dumbbell lateral raise",
    "aliases": [],
    "movement_pattern": "shoulder_abduction",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "side_delts",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Low incline dumbbell press",
    "aliases": [],
    "movement_pattern": "incline_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Low-to-high cable woodchopper",
    "aliases": [],
    "movement_pattern": "trunk_rotation",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Lu raise",
    "aliases": [],
    "movement_pattern": "shoulder_abduction",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "side_delts",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Lying cable curl",
    "aliases": [],
    "movement_pattern": "elbow_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Lying cable pullover",
    "aliases": [],
    "movement_pattern": "shoulder_extension",
    "length_bias": "lengthened",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "chest",
        "role": "indirect"
      },
      {
        "muscle": "triceps",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Lying cable triceps extension",
    "aliases": [],
    "movement_pattern": "elbow_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Lying leg raise",
    "aliases": [],
    "movement_pattern": "spinal_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Lying side lateral raise",
    "aliases": [],
    "movement_pattern": "shoulder_abduction",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "side_delts",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Lying windshield wiper",
    "aliases": [],
    "movement_pattern": "trunk_rotation",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Machine assisted chin-up",
    "aliases": [],
    "movement_pattern": "vertical_pull",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Machine assisted pull-up",
    "aliases": [],
    "movement_pattern": "vertical_pull",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Machine chest press",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Machine crunch",
    "aliases": [],
    "movement_pattern": "spinal_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Machine glute kickback",
    "aliases": [],
    "movement_pattern": "hip_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Machine hip abduction",
    "aliases": [],
    "movement_pattern": "hip_abduction",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Machine hip adduction",
    "aliases": [],
    "movement_pattern": "hip_adduction",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "adductors",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Muscle-up",
    "aliases": [],
    "movement_pattern": "shoulder_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "chest",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Neutral-grip dumbbell bench press",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Neutral-grip dumbbell shoulder press",
    "aliases": [],
    "movement_pattern": "vertical_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "side_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Oblique crunch",
    "aliases": [],
    "movement_pattern": "spinal_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "One-arm chin-up",
    "aliases": [],
    "movement_pattern": "vertical_pull",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "One-arm push-up",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "abs",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Overhead cable curl",
    "aliases": [],
    "movement_pattern": "elbow_flexion",
    "length_bias": "lengthened",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Overhead dumbbell triceps extension",
    "aliases": [],
    "movement_pattern": "elbow_extension",
    "length_bias": "lengthened",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Overhead press",
    "aliases": [],
    "movement_pattern": "vertical_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "side_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Overhead squat",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Pendlay row",
    "aliases": [],
    "movement_pattern": "horizontal_row",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "rear_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Pike push-up",
    "aliases": [],
    "movement_pattern": "shoulder_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Pistol squat",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Planche lean",
    "aliases": [],
    "movement_pattern": "shoulder_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Plank",
    "aliases": [],
    "movement_pattern": "spinal_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": true,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Plate front raise",
    "aliases": [],
    "movement_pattern": "shoulder_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Power clean",
    "aliases": [],
    "movement_pattern": "hip_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 5,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "calves",
        "role": "direct"
      },
      {
        "muscle": "traps",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Power snatch",
    "aliases": [],
    "movement_pattern": "hip_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 5,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "traps",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Prone dumbbell external rotation",
    "aliases": [],
    "movement_pattern": "external_rotation",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "rear_delts",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Prone T raise",
    "aliases": [],
    "movement_pattern": "rear_delt_fly",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "rear_delts",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Prone W raise",
    "aliases": [],
    "movement_pattern": "external_rotation",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "rear_delts",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Prone Y raise",
    "aliases": [],
    "movement_pattern": "shoulder_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Pseudo planche push-up",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Push jerk",
    "aliases": [],
    "movement_pattern": "shoulder_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "quads",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Push press",
    "aliases": [],
    "movement_pattern": "vertical_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "side_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Rack pull",
    "aliases": [],
    "movement_pattern": "hinge",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "direct"
      },
      {
        "muscle": "lower_back",
        "role": "direct"
      },
      {
        "muscle": "traps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Renegade row",
    "aliases": [],
    "movement_pattern": "horizontal_row",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "abs",
        "role": "direct"
      },
      {
        "muscle": "rear_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Reverse crunch",
    "aliases": [],
    "movement_pattern": "spinal_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Reverse Nordic",
    "aliases": [],
    "movement_pattern": "knee_extension",
    "length_bias": "lengthened",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Reverse plank",
    "aliases": [],
    "movement_pattern": "shoulder_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": true,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "chest",
        "role": "indirect"
      },
      {
        "muscle": "triceps",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Reverse-grip bench press",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Reverse-grip dumbbell bench press",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Reverse-grip preacher curl",
    "aliases": [],
    "movement_pattern": "elbow_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Reverse-grip tricep pushdown",
    "aliases": [],
    "movement_pattern": "elbow_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Russian twist",
    "aliases": [],
    "movement_pattern": "trunk_rotation",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Seated barbell overhead press",
    "aliases": [],
    "movement_pattern": "vertical_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "side_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Seated bent-over dumbbell reverse fly",
    "aliases": [],
    "movement_pattern": "rear_delt_fly",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "rear_delts",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Seated cable row",
    "aliases": [],
    "movement_pattern": "horizontal_row",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "rear_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Seated dip machine",
    "aliases": [],
    "movement_pattern": "dip",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Seated dumbbell calf raise",
    "aliases": [],
    "movement_pattern": "calf_raise",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "calves",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Seated dumbbell external rotation",
    "aliases": [],
    "movement_pattern": "external_rotation",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "rear_delts",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Seated dumbbell lateral raise",
    "aliases": [],
    "movement_pattern": "shoulder_abduction",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "side_delts",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Seated dumbbell shrug",
    "aliases": [],
    "movement_pattern": "shrug",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "traps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Seated leg curl",
    "aliases": [],
    "movement_pattern": "knee_flexion",
    "length_bias": "lengthened",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "hamstrings",
        "role": "direct"
      },
      {
        "muscle": "calves",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Seated leg press",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Seated leg press calf raise",
    "aliases": [],
    "movement_pattern": "calf_raise",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "calves",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Shrimp squat",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Side plank",
    "aliases": [],
    "movement_pattern": "lateral_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": true,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Side plank hip dip",
    "aliases": [],
    "movement_pattern": "lateral_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Side plank leg raise",
    "aliases": [],
    "movement_pattern": "hip_abduction",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "abs",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Side-lying dumbbell external rotation",
    "aliases": [],
    "movement_pattern": "external_rotation",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "rear_delts",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Side-lying hip adduction",
    "aliases": [],
    "movement_pattern": "hip_adduction",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "adductors",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Side-lying leg raise",
    "aliases": [],
    "movement_pattern": "hip_abduction",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Side-lying rear delt fly",
    "aliases": [],
    "movement_pattern": "rear_delt_fly",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "rear_delts",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Single-arm cable chest press",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "abs",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Single-arm cable curl",
    "aliases": [],
    "movement_pattern": "elbow_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Single-arm cable fly",
    "aliases": [],
    "movement_pattern": "chest_fly",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Single-arm cable front raise",
    "aliases": [],
    "movement_pattern": "shoulder_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Single-arm cable shoulder press",
    "aliases": [],
    "movement_pattern": "vertical_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "side_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Single-arm cable shrug",
    "aliases": [],
    "movement_pattern": "shrug",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "traps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Single-arm dumbbell bench press",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "abs",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Single-arm dumbbell lateral raise",
    "aliases": [],
    "movement_pattern": "shoulder_abduction",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "side_delts",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Single-arm dumbbell shoulder press",
    "aliases": [],
    "movement_pattern": "vertical_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "side_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Single-arm dumbbell shrug",
    "aliases": [],
    "movement_pattern": "shrug",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "traps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Single-arm dumbbell snatch",
    "aliases": [],
    "movement_pattern": "hip_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "traps",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Single-arm inverted row",
    "aliases": [],
    "movement_pattern": "horizontal_row",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "abs",
        "role": "direct"
      },
      {
        "muscle": "rear_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Single-arm machine chest press",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Single-arm machine row",
    "aliases": [],
    "movement_pattern": "horizontal_row",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "rear_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Single-arm machine shoulder press",
    "aliases": [],
    "movement_pattern": "vertical_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "side_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Single-arm overhead cable triceps extension",
    "aliases": [],
    "movement_pattern": "elbow_extension",
    "length_bias": "lengthened",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Single-arm overhead dumbbell triceps extension",
    "aliases": [],
    "movement_pattern": "elbow_extension",
    "length_bias": "lengthened",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Single-arm pec deck fly",
    "aliases": [],
    "movement_pattern": "chest_fly",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Single-arm reverse pec deck",
    "aliases": [],
    "movement_pattern": "rear_delt_fly",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "rear_delts",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Single-arm straight-arm pulldown",
    "aliases": [],
    "movement_pattern": "shoulder_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Single-leg calf raise",
    "aliases": [],
    "movement_pattern": "calf_raise",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "calves",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Single-leg dumbbell calf raise",
    "aliases": [],
    "movement_pattern": "calf_raise",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "calves",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Single-leg dumbbell Romanian deadlift",
    "aliases": [],
    "movement_pattern": "hinge",
    "length_bias": "lengthened",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "direct"
      },
      {
        "muscle": "lower_back",
        "role": "indirect"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Single-leg glute bridge",
    "aliases": [],
    "movement_pattern": "hip_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Single-leg hip thrust",
    "aliases": [],
    "movement_pattern": "hip_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Single-leg leg press",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Single-leg seated leg curl",
    "aliases": [],
    "movement_pattern": "knee_flexion",
    "length_bias": "lengthened",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "hamstrings",
        "role": "direct"
      },
      {
        "muscle": "calves",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Single-leg seated leg press",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Sit-up",
    "aliases": [],
    "movement_pattern": "spinal_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Skater squat",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Skull crusher",
    "aliases": [],
    "movement_pattern": "elbow_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Smith machine behind-the-neck press",
    "aliases": [],
    "movement_pattern": "vertical_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "side_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Smith machine bench press",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Smith machine Bulgarian split squat",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Smith machine calf raise",
    "aliases": [],
    "movement_pattern": "calf_raise",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "calves",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Smith machine close-grip bench press",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Smith machine deadlift",
    "aliases": [],
    "movement_pattern": "hinge",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "direct"
      },
      {
        "muscle": "lower_back",
        "role": "indirect"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Smith machine decline bench press",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Smith machine front squat",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Smith machine good morning",
    "aliases": [],
    "movement_pattern": "hinge",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "lower_back",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Smith machine hip thrust",
    "aliases": [],
    "movement_pattern": "hip_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Smith machine incline bench press",
    "aliases": [],
    "movement_pattern": "incline_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Smith machine reverse lunge",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Smith machine Romanian deadlift",
    "aliases": [],
    "movement_pattern": "hinge",
    "length_bias": "lengthened",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "direct"
      },
      {
        "muscle": "lower_back",
        "role": "indirect"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Smith machine seated calf raise",
    "aliases": [],
    "movement_pattern": "calf_raise",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "calves",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Smith machine shoulder press",
    "aliases": [],
    "movement_pattern": "vertical_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "side_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Smith machine shrug",
    "aliases": [],
    "movement_pattern": "shrug",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "traps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Smith machine split squat",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Smith machine squat",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Smith machine upright row",
    "aliases": [],
    "movement_pattern": "shoulder_abduction",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "side_delts",
        "role": "direct"
      },
      {
        "muscle": "traps",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Snatch-grip deadlift",
    "aliases": [],
    "movement_pattern": "hinge",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "lower_back",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Spider curl",
    "aliases": [],
    "movement_pattern": "elbow_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Spiderman push-up",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "abs",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Staggered push-up",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Standing barbell calf raise",
    "aliases": [],
    "movement_pattern": "calf_raise",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "calves",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Standing dumbbell shoulder press",
    "aliases": [],
    "movement_pattern": "vertical_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "side_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Standing single-arm cable row",
    "aliases": [],
    "movement_pattern": "horizontal_row",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": true,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "abs",
        "role": "direct"
      },
      {
        "muscle": "rear_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Straddle front lever",
    "aliases": [],
    "movement_pattern": "shoulder_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "abs",
        "role": "direct"
      },
      {
        "muscle": "chest",
        "role": "indirect"
      },
      {
        "muscle": "triceps",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Straight bar dip",
    "aliases": [],
    "movement_pattern": "dip",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "chest",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Straight-arm cable pulldown",
    "aliases": [],
    "movement_pattern": "shoulder_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Suitcase carry",
    "aliases": [],
    "movement_pattern": "lateral_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      },
      {
        "muscle": "traps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Sumo deadlift",
    "aliases": [],
    "movement_pattern": "hinge",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "direct"
      },
      {
        "muscle": "hamstrings",
        "role": "direct"
      },
      {
        "muscle": "lower_back",
        "role": "indirect"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Superman",
    "aliases": [],
    "movement_pattern": "spinal_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lower_back",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Svend press",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "T push-up",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "abs",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Tate press",
    "aliases": [],
    "movement_pattern": "elbow_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Toes-to-bar",
    "aliases": [],
    "movement_pattern": "spinal_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      },
      {
        "muscle": "lats",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Tuck front lever",
    "aliases": [],
    "movement_pattern": "shoulder_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "abs",
        "role": "direct"
      },
      {
        "muscle": "chest",
        "role": "indirect"
      },
      {
        "muscle": "triceps",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Tuck front lever row",
    "aliases": [],
    "movement_pattern": "horizontal_row",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "rear_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Tuck planche",
    "aliases": [],
    "movement_pattern": "shoulder_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Turkish get-up",
    "aliases": [],
    "movement_pattern": "shoulder_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "abs",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Typewriter pull-up",
    "aliases": [],
    "movement_pattern": "vertical_pull",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Typewriter push-up",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Underhand barbell row",
    "aliases": [],
    "movement_pattern": "horizontal_row",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "rear_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Underhand inverted row",
    "aliases": [],
    "movement_pattern": "horizontal_row",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "rear_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "V-up",
    "aliases": [],
    "movement_pattern": "spinal_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Waiter curl",
    "aliases": [],
    "movement_pattern": "elbow_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Wall handstand hold",
    "aliases": [],
    "movement_pattern": "shoulder_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": true,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "traps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Wall handstand push-up",
    "aliases": [],
    "movement_pattern": "shoulder_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "traps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Wall sit",
    "aliases": [],
    "movement_pattern": "knee_extension",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Wall walk",
    "aliases": [],
    "movement_pattern": "shoulder_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Weighted crunch",
    "aliases": [],
    "movement_pattern": "spinal_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Weighted decline sit-up",
    "aliases": [],
    "movement_pattern": "spinal_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Weighted Russian twist",
    "aliases": [],
    "movement_pattern": "trunk_rotation",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "abs",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Wide-grip barbell curl",
    "aliases": [],
    "movement_pattern": "elbow_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 2,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Wide-grip bench press",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Wide-grip inverted row",
    "aliases": [],
    "movement_pattern": "horizontal_row",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "rear_delts",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Wide-grip lat pulldown",
    "aliases": [],
    "movement_pattern": "vertical_pull",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Wide-grip pull-up",
    "aliases": [],
    "movement_pattern": "vertical_pull",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "lats",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Wide-grip push-up",
    "aliases": [],
    "movement_pattern": "horizontal_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "chest",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "front_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Wide-grip seated cable row",
    "aliases": [],
    "movement_pattern": "horizontal_row",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "rear_delts",
        "role": "direct"
      },
      {
        "muscle": "upper_back",
        "role": "direct"
      },
      {
        "muscle": "biceps",
        "role": "direct"
      }
    ]
  },
  {
    "name": "Z press",
    "aliases": [],
    "movement_pattern": "vertical_press",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "front_delts",
        "role": "direct"
      },
      {
        "muscle": "triceps",
        "role": "direct"
      },
      {
        "muscle": "side_delts",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Zercher squat",
    "aliases": [],
    "movement_pattern": "squat",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 4,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "quads",
        "role": "direct"
      },
      {
        "muscle": "glutes",
        "role": "direct"
      },
      {
        "muscle": "adductors",
        "role": "indirect"
      }
    ]
  },
  {
    "name": "Zottman curl",
    "aliases": [],
    "movement_pattern": "elbow_flexion",
    "length_bias": "mid",
    "region": null,
    "fatigue_cost": 3,
    "is_timed": false,
    "unilateral": false,
    "muscles": [
      {
        "muscle": "biceps",
        "role": "direct"
      },
      {
        "muscle": "forearms",
        "role": "direct"
      }
    ]
  }
]
$json$::jsonb) e
), ins as (
  insert into public.exercise (name, movement_pattern, length_bias, region, fatigue_cost, is_timed, unilateral)
  select e->>'name', e->>'movement_pattern', e->>'length_bias', e->>'region', (e->>'fatigue_cost')::smallint, (e->>'is_timed')::bool, (e->>'unilateral')::bool
  from src
  returning id, name
)
insert into public.exercise_muscle (exercise_id, muscle, role)
select ins.id, (m->>'muscle')::public.muscle, m->>'role'
from src
join ins on ins.name = src.e->>'name'
cross join jsonb_array_elements(src.e->'muscles') m;

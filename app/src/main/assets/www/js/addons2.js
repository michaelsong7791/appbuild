/* Forge v1.13 — more add-on programs: sport strength, joint care, challenges, gear-based finishers, recovery. Same item format as addons.js. */
(function () {
  'use strict';
  // two catalogue entries ship without written steps
  const INS = {
    Side_Bridge: ['Lie on your side with your elbow under your shoulder and your legs stacked (bend your knees to make it easier).', 'Brace your stomach and lift your hips until head, hips and feet form a straight line.', 'Hold while breathing normally; do not let the hips sag or roll back.', 'Lower with control and repeat on the other side.'],
    'One-Arm_Kettlebell_Swings': ['Stand with feet a little wider than your hips, the kettlebell slightly in front of you.', 'Push your hips back with a flat back and hike the bell between your legs with one hand.', 'Snap your hips forward so the bell floats to chest height; the arm only guides it.', 'Let it fall, push your hips back again and repeat. Switch hands halfway through the set.'],
  };
  (window.EXDB || []).forEach(e => { if (INS[e.id] && !(e.ins || []).length) e.ins = INS[e.id]; });
  // no demo of their own: show the closest matching movement
  (window.EXDB || []).forEach(e => { if (['Kettlebell_Halo', 'Kettlebell_Halo_With_Overhead_Extension', 'Kettlebell_Overhead_Triceps_Extension'].includes(e.id)) e.img = 'Standing_Dumbbell_Triceps_Extension'; });
  const S = (t, ...items) => ({ t, items });
  const ladder = (names, rows) => rows.map((r, i) => S(names[i] || 'Session ' + (i + 1), ...r));
  window.ADDONS.push(
    {
      id: 'runner', cat: 'Sport', name: "Runner's Strength", icon: '🏃', color: '#2fd3a8', min: 20, level: 'All levels', suggest: [2, 5],
      desc: 'Calves, hips, hamstrings and trunk: the parts that take the load when you run. Two short sessions a week, on easy or rest days. No equipment.',
      sessions: [
        S('Calves & hips', ['x_calf_raise_bw', 3, 15, 'r', 30], ['Side_Leg_Raises', 3, 15, 'r', 20], ['Single_Leg_Glute_Bridge', 3, 10, 'r', 30], ['Side_Bridge', 2, 25, 's', 20]),
        S('Single leg', ['Split_Squats', 3, 10, 'r', 45], ['x_calf_raise_bw', 3, 18, 'r', 30], ['x_bird_dog', 2, 10, 'r', 20], ['Plank', 2, 40, 's', 30]),
        S('Hamstrings', ['Single_Leg_Glute_Bridge', 3, 12, 'r', 30], ['Bodyweight_Walking_Lunge', 3, 12, 'r', 45], ['x_wall_sit', 2, 40, 's', 30], ['Side_Leg_Raises', 3, 18, 'r', 20]),
        S('Stiffness', ['x_calf_raise_bw', 4, 15, 'r', 30], ['Rope_Jumping', 3, 30, 's', 45], ['Split_Squats', 3, 12, 'r', 45], ['Dead_Bug', 2, 12, 'r', 20]),
        S('Hills', ['Step-up_with_Knee_Raise', 3, 12, 'r', 45], ['Single_Leg_Glute_Bridge', 3, 14, 'r', 30], ['x_calf_raise_bw', 3, 22, 'r', 30], ['Side_Bridge', 3, 30, 's', 20]),
        S('Springs', ['x_skater_jump', 3, 10, 'r', 45], ['Single-Leg_Hop_Progression', 3, 6, 'r', 60], ['Bodyweight_Walking_Lunge', 3, 14, 'r', 45], ['Plank', 2, 60, 's', 30]),
      ],
    },
    {
      id: 'rower', cat: 'Sport', name: "Rower's Strength", icon: '🚣', color: '#6aa8ff', min: 20, level: 'All levels', suggest: [2, 5],
      desc: 'Hip hinge, pulling and trunk strength for a stronger drive, plus hip mobility for a longer catch. Resistance band helps.',
      sessions: [
        S('Hinge & pull', ['v_band_rdl', 3, 15, 'r', 30], ['v_band_row', 3, 15, 'r', 30], ['Dead_Bug', 3, 10, 'r', 20], ['Kneeling_Hip_Flexor', 2, 30, 's', 5]),
        S('Legs & trunk', ['Bodyweight_Squat', 3, 20, 'r', 30], ['x_hollow_hold', 3, 20, 's', 30], ['v_band_facepull', 3, 15, 'r', 20], ['Seated_Floor_Hamstring_Stretch', 2, 40, 's', 5]),
        S('Posterior chain', ['v_band_deadlift', 3, 15, 'r', 45], ['Single_Leg_Glute_Bridge', 3, 12, 'r', 30], ['p_swimming', 3, 30, 's', 20], ['Side_Bridge', 2, 30, 's', 20]),
        S('Upper balance', ['Pushups', 3, 10, 'r', 45], ['v_band_row', 3, 18, 'r', 30], ['External_Rotation_with_Band', 2, 15, 'r', 20], ['Upper_Back_Stretch', 2, 30, 's', 5]),
        S('Power', ['Freehand_Jump_Squat', 3, 8, 'r', 60], ['v_band_rdl', 3, 18, 'r', 30], ['x_hollow_hold', 3, 30, 's', 30], ['y_pigeon', 2, 45, 's', 5]),
        S('Full drive', ['v_band_deadlift', 4, 15, 'r', 45], ['Bodyweight_Squat', 3, 25, 'r', 30], ['v_band_row', 4, 15, 'r', 30], ['Plank', 2, 60, 's', 30]),
      ],
    },
    {
      id: 'shouldercare', cat: 'Joint care', name: 'Healthy Shoulders', icon: '🦾', color: '#b18cff', min: 12, level: 'All levels', suggest: [1, 4],
      desc: 'Rotator cuff, shoulder-blade control and upper-back work to balance pressing. Light band, slow reps. Stop if it causes joint pain.',
      sessions: [
        S('Cuff basics', ['External_Rotation_with_Band', 3, 15, 'r', 20], ['Internal_Rotation_with_Band', 2, 15, 'r', 20], ['Band_Pull_Apart', 3, 15, 'r', 20], ['Arm_Circles', 1, 30, 's', 5]),
        S('Shoulder blades', ['v_band_facepull', 3, 15, 'r', 20], ['p_swimming', 2, 30, 's', 20], ['y_down_dog', 2, 30, 's', 10], ['Band_Pull_Apart', 2, 20, 'r', 20]),
        S('Hang & pull', ['x_dead_hang', 3, 20, 's', 30], ['Scapular_Pull-Up', 3, 8, 'r', 30], ['External_Rotation_with_Band', 3, 15, 'r', 20]),
        S('Rear delts', ['v_band_rearfly', 3, 15, 'r', 20], ['v_band_facepull', 3, 18, 'r', 20], ['Chest_And_Front_Of_Shoulder_Stretch', 2, 30, 's', 5, 'Doorway stretch']),
        S('Overhead control', ['y_down_dog', 2, 40, 's', 10], ['v_band_ohp', 3, 12, 'r', 30], ['External_Rotation_with_Band', 3, 18, 'r', 20], ['Upper_Back_Stretch', 2, 30, 's', 5]),
        S('Endurance', ['Band_Pull_Apart', 3, 25, 'r', 20], ['v_band_facepull', 3, 20, 'r', 20], ['x_dead_hang', 3, 30, 's', 30], ['External_Rotation_with_Band', 2, 20, 'r', 20]),
      ],
    },
    {
      id: 'backcare', cat: 'Joint care', name: 'Resilient Lower Back', icon: '🧷', color: '#2fd3a8', min: 12, level: 'Beginner', suggest: [1, 3, 5],
      desc: 'Trunk endurance and hip strength with a neutral spine. For prevention and everyday stiffness, not for sharp pain, or pain, numbness or weakness down a leg: see a clinician for those.',
      sessions: [
        S('The big three', ['x_bird_dog', 3, 8, 'r', 20], ['Side_Bridge', 3, 15, 's', 20], ['Dead_Bug', 3, 8, 'r', 20], ['Cat_Stretch', 1, 8, 'r', 5]),
        S('Hips first', ['Butt_Lift_Bridge', 3, 15, 'r', 20], ['x_bird_dog', 3, 10, 'r', 20], ['Kneeling_Hip_Flexor', 2, 30, 's', 5], ['Childs_Pose', 1, 45, 's', 5]),
        S('Endurance', ['Side_Bridge', 3, 25, 's', 20], ['Plank', 3, 30, 's', 30], ['p_swimming', 2, 20, 's', 20], ['Knee_Across_The_Body', 2, 30, 's', 5]),
        S('Single leg', ['Single_Leg_Glute_Bridge', 3, 10, 'r', 30], ['Dead_Bug', 3, 12, 'r', 20], ['x_bird_dog', 2, 12, 'r', 20], ['Cat_Stretch', 1, 10, 'r', 5]),
        S('Hinge', ['v_band_rdl', 3, 15, 'r', 30], ['Side_Bridge', 3, 30, 's', 20], ['Superman', 2, 20, 's', 20], ['Childs_Pose', 1, 60, 's', 5]),
        S('Put together', ['x_bird_dog', 3, 12, 'r', 20], ['Butt_Lift_Bridge', 3, 20, 'r', 20], ['Plank', 3, 45, 's', 30], ['Side_Bridge', 2, 35, 's', 20]),
      ],
    },
    {
      id: 'kneecare', cat: 'Joint care', name: 'Strong Knees', icon: '🦵', color: '#f5b83d', min: 15, level: 'Beginner → intermediate', suggest: [2, 5],
      desc: 'Quads, hips and calves, from static holds to controlled single-leg work. Keep any discomfort mild; stop if a knee swells, locks or gives way.',
      sessions: [
        S('Hold', ['x_wall_sit', 4, 30, 's', 45], ['Butt_Lift_Bridge', 3, 15, 'r', 20], ['x_calf_raise_bw', 3, 15, 'r', 30]),
        S('Hips', ['Side_Leg_Raises', 3, 15, 'r', 20], ['x_wall_sit', 3, 40, 's', 45], ['Single_Leg_Glute_Bridge', 3, 10, 'r', 30]),
        S('Slow squats', ['Bodyweight_Squat', 3, 12, 'r', 45, 'Slow squat (4 s down)'], ['x_calf_raise_bw', 3, 18, 'r', 30], ['Side_Leg_Raises', 3, 18, 'r', 20]),
        S('Split stance', ['Split_Squats', 3, 8, 'r', 45], ['x_wall_sit', 3, 45, 's', 45], ['Butt_Lift_Bridge', 3, 20, 'r', 20]),
        S('Steps', ['Step-up_with_Knee_Raise', 3, 10, 'r', 45], ['Split_Squats', 3, 10, 'r', 45], ['x_calf_raise_bw', 3, 20, 'r', 30]),
        S('Control', ['Split_Squats', 3, 12, 'r', 45], ['Step-up_with_Knee_Raise', 3, 12, 'r', 45], ['x_wall_sit', 2, 60, 's', 45], ['Quad_Stretch', 2, 30, 's', 5]),
      ],
    },
    {
      id: 'grip', cat: 'Gear finishers', name: 'Grip & Forearms', icon: '🤝', color: '#ff9d4a', min: 12, level: 'All levels', suggest: [2, 5],
      desc: 'Hangs, wrist curls and rotation for stronger deadlifts, rows and pull-ups. Needs dumbbells and a bar to hang from.',
      sessions: [
        S('Hang', ['x_dead_hang', 4, 20, 's', 45], ['Seated_Dumbbell_Palms-Up_Wrist_Curl', 3, 15, 'r', 30], ['Seated_Dumbbell_Palms-Down_Wrist_Curl', 3, 15, 'r', 30]),
        S('Rotation', ['Dumbbell_Lying_Pronation', 3, 12, 'r', 30], ['Dumbbell_Lying_Supination', 3, 12, 'r', 30], ['Hammer_Curls', 3, 12, 'r', 45]),
        S('Longer hang', ['x_dead_hang', 4, 30, 's', 45], ['Zottman_Curl', 3, 10, 'r', 45], ['Seated_Dumbbell_Palms-Down_Wrist_Curl', 3, 18, 'r', 30]),
        S('Mix', ['Seated_Dumbbell_Palms-Up_Wrist_Curl', 3, 18, 'r', 30], ['Hammer_Curls', 3, 15, 'r', 45], ['x_dead_hang', 3, 40, 's', 60]),
        S('Balance', ['Seated_Dumbbell_Palms-Down_Wrist_Curl', 4, 15, 'r', 30], ['Dumbbell_Lying_Supination', 3, 15, 'r', 30], ['Dumbbell_Lying_Pronation', 3, 15, 'r', 30]),
        S('Test', ['x_dead_hang', 2, 60, 's', 90], ['Zottman_Curl', 3, 12, 'r', 45], ['Seated_Dumbbell_Palms-Up_Wrist_Curl', 2, 20, 'r', 30]),
      ],
    },
    {
      id: 'arms', cat: 'Gear finishers', name: 'Dumbbell Arm Finisher', icon: '💪', color: '#ff6a33', min: 14, level: 'All levels', suggest: [2, 5],
      desc: 'Biceps and triceps in under 15 minutes. Forge picks the weights and raises them as you progress. Needs dumbbells.',
      sessions: [
        S('Basics', ['Dumbbell_Bicep_Curl', 3, 12, 'r', 45], ['Standing_Dumbbell_Triceps_Extension', 3, 12, 'r', 45], ['Hammer_Curls', 2, 12, 'r', 45]),
        S('Stretch focus', ['Incline_Dumbbell_Curl', 3, 10, 'r', 45], ['Lying_Dumbbell_Tricep_Extension', 3, 12, 'r', 45], ['Concentration_Curls', 2, 12, 'r', 30]),
        S('Pump', ['Hammer_Curls', 3, 15, 'r', 30], ['Tricep_Dumbbell_Kickback', 3, 15, 'r', 30], ['Dumbbell_Bicep_Curl', 2, 15, 'r', 30], ['Bench_Dips', 2, 12, 'r', 45]),
        S('Heavier', ['Dumbbell_Alternate_Bicep_Curl', 4, 8, 'r', 60], ['Close-Grip_Dumbbell_Press', 4, 8, 'r', 60], ['Zottman_Curl', 2, 10, 'r', 45]),
        S('Peak', ['Concentration_Curls', 3, 12, 'r', 30], ['Standing_Dumbbell_Triceps_Extension', 3, 15, 'r', 45], ['Hammer_Curls', 3, 12, 'r', 45]),
        S('All in', ['Incline_Dumbbell_Curl', 3, 12, 'r', 45], ['Lying_Dumbbell_Tricep_Extension', 3, 15, 'r', 45], ['Dumbbell_Bicep_Curl', 2, 20, 'r', 30], ['Tricep_Dumbbell_Kickback', 2, 20, 'r', 30]),
      ],
    },
    {
      id: 'kettlebell', cat: 'Gear finishers', name: 'Kettlebell Conditioning', icon: '🔔', color: '#ff4a4a', min: 20, level: 'Intermediate', suggest: [3, 6],
      desc: 'Swings, cleans, squats and get-ups with one kettlebell: strength and heart rate together. Learn the swing light first.',
      sessions: [
        S('Hinge & squat', ['One-Arm_Kettlebell_Swings', 4, 12, 'r', 45], ['Goblet_Squat', 3, 12, 'r', 45], ['Kettlebell_Pass_Between_The_Legs', 2, 20, 'r', 30]),
        S('Press & row', ['One-Arm_Kettlebell_Row', 3, 10, 'r', 45], ['One-Arm_Kettlebell_Push_Press', 3, 8, 'r', 45], ['Kettlebell_Pass_Between_The_Legs', 3, 20, 'r', 30]),
        S('Clean', ['One-Arm_Kettlebell_Clean', 4, 8, 'r', 45], ['Goblet_Squat', 3, 15, 'r', 45], ['One-Arm_Kettlebell_Swings', 3, 15, 'r', 45]),
        S('Get-up', ['Kettlebell_Turkish_Get-Up_Lunge_style', 4, 2, 'r', 60], ['Kettlebell_Windmill', 3, 6, 'r', 45], ['One-Arm_Kettlebell_Swings', 4, 12, 'r', 45]),
        S('Complex', ['One-Arm_Kettlebell_Clean', 3, 8, 'r', 30], ['One-Arm_Kettlebell_Push_Press', 3, 8, 'r', 30], ['Goblet_Squat', 3, 12, 'r', 45], ['One-Arm_Kettlebell_Row', 3, 12, 'r', 45]),
        S('Swing day', ['One-Arm_Kettlebell_Swings', 8, 15, 'r', 45], ['Kettlebell_Figure_8', 3, 20, 'r', 30], ['Goblet_Squat', 2, 15, 'r', 45]),
      ],
    },
    {
      id: 'pushup', cat: 'Challenge', name: 'Push-Up Builder', icon: '🫸', color: '#6aa8ff', min: 12, level: 'Beginner → intermediate', suggest: [1, 3, 5],
      desc: 'Twelve sessions from incline push-ups to sets of 20 on the floor. Repeat a session if you missed its reps.',
      sessions: ladder(['Incline base', 'Incline volume', 'Shoulder taps', 'First floor sets', 'Floor volume', 'Close grip', 'Tens', 'Mixed hands', 'Fifteens', 'Feet up', 'Density', 'Max test'], [
        [['Incline_Push-Up', 4, 8, 'r', 60], ['Plank', 2, 30, 's', 30]], [['Incline_Push-Up', 4, 12, 'r', 60], ['x_plank_tap', 2, 16, 'r', 30]],
        [['Incline_Push-Up', 3, 15, 'r', 60], ['x_plank_tap', 3, 20, 'r', 30], ['Band_Pull_Apart', 2, 15, 'r', 20]], [['Pushups', 5, 5, 'r', 60], ['Incline_Push-Up', 2, 12, 'r', 45]],
        [['Pushups', 5, 7, 'r', 60], ['Plank', 2, 45, 's', 30]], [['Push-Ups_-_Close_Triceps_Position', 4, 6, 'r', 60], ['Pushups', 2, 8, 'r', 60]],
        [['Pushups', 4, 10, 'r', 75], ['x_plank_tap', 2, 24, 'r', 30]], [['Pushups_Close_and_Wide_Hand_Positions', 4, 10, 'r', 60], ['Band_Pull_Apart', 2, 20, 'r', 20]],
        [['Pushups', 4, 15, 'r', 90], ['Plank', 2, 60, 's', 30]], [['Decline_Push-Up', 4, 8, 'r', 75], ['Pushups', 2, 12, 'r', 60]],
        [['Pushups', 6, 10, 'r', 30], ['x_plank_tap', 2, 30, 'r', 30]], [['Pushups', 1, 30, 'r', 120, 'Max push-ups'], ['Pushups', 2, 15, 'r', 75]],
      ]),
    },
    {
      id: 'pullup', cat: 'Challenge', name: 'First Pull-Up', icon: '🧗', color: '#b18cff', min: 15, level: 'Beginner → intermediate', suggest: [1, 3, 5],
      desc: 'Twelve sessions: hangs, rows and band-assisted reps up to unassisted pull-ups. Needs a pull-up bar; a band helps.',
      sessions: ladder(['Hang', 'Rows', 'Shoulder blades', 'Assisted', 'Row volume', 'Assisted volume', 'Chin-ups', 'Longer hang', 'Singles', 'Mixed', 'Doubles', 'Test'], [
        [['x_dead_hang', 4, 20, 's', 45], ['Inverted_Row', 3, 8, 'r', 60]], [['Inverted_Row', 4, 10, 'r', 60], ['Scapular_Pull-Up', 3, 6, 'r', 45]],
        [['Scapular_Pull-Up', 4, 8, 'r', 45], ['x_dead_hang', 3, 30, 's', 45], ['v_band_curl', 2, 15, 'r', 30]], [['Band_Assisted_Pull-Up', 4, 5, 'r', 75], ['Inverted_Row', 3, 10, 'r', 60]],
        [['Inverted_Row', 5, 10, 'r', 60], ['x_hollow_hold', 3, 20, 's', 30]], [['Band_Assisted_Pull-Up', 5, 6, 'r', 75], ['Scapular_Pull-Up', 2, 10, 'r', 45]],
        [['Chin-Up', 5, 1, 'r', 90], ['Band_Assisted_Pull-Up', 3, 6, 'r', 75]], [['x_dead_hang', 3, 45, 's', 60], ['Inverted_Row', 4, 12, 'r', 60]],
        [['Pullups', 5, 1, 'r', 90], ['Band_Assisted_Pull-Up', 3, 8, 'r', 75]], [['Chin-Up', 5, 2, 'r', 90], ['Inverted_Row', 3, 12, 'r', 60]],
        [['Pullups', 5, 2, 'r', 90], ['x_hollow_hold', 3, 30, 's', 30]], [['Pullups', 1, 5, 'r', 120, 'Max pull-ups'], ['Chin-Up', 3, 2, 'r', 90]],
      ]),
    },
    {
      id: 'hipflex', cat: 'Mobility', name: 'Hips & Hamstrings', icon: '🧎', color: '#2fd3a8', min: 15, level: 'All levels', suggest: [2, 4, 0],
      desc: 'Longer holds for tight hips and hamstrings, useful after running, rowing or a day at a desk. Ease in; never bounce.',
      sessions: [
        S('Hip flexors', ['Kneeling_Hip_Flexor', 2, 45, 's', 5], ['y_warrior1', 2, 30, 's', 5], ['On-Your-Back_Quad_Stretch', 2, 40, 's', 5], ['y_pigeon', 2, 45, 's', 5]),
        S('Hamstrings', ['90_90_Hamstring', 2, 45, 's', 5], ['y_down_dog', 2, 40, 's', 5], ['Seated_Floor_Hamstring_Stretch', 2, 45, 's', 5], ['Inchworm', 2, 6, 'r', 15]),
        S('Inner thighs', ['Adductor_Groin', 2, 45, 's', 5], ['The_Straddle', 2, 45, 's', 5], ['y_happy_baby', 2, 45, 's', 5], ['Groiners', 2, 8, 'r', 15]),
        S('Glutes', ['y_pigeon', 2, 60, 's', 5], ['Ankle_On_The_Knee', 2, 45, 's', 5], ['Knee_Across_The_Body', 2, 45, 's', 5], ['Hug_Knees_To_Chest', 1, 60, 's', 5]),
        S('Full range', ['Worlds_Greatest_Stretch', 2, 6, 'r', 10], ['Kneeling_Hip_Flexor', 2, 60, 's', 5], ['The_Straddle', 2, 60, 's', 5], ['y_triangle', 2, 30, 's', 5]),
        S('Long holds', ['y_pigeon', 2, 75, 's', 5], ['Seated_Floor_Hamstring_Stretch', 2, 75, 's', 5], ['y_happy_baby', 2, 60, 's', 5], ['Kneeling_Hip_Flexor', 2, 60, 's', 5]),
      ],
    },
    {
      id: 'foamroll', cat: 'Recovery', name: 'Foam Roll & Recover', icon: '🧻', color: '#6aa8ff', min: 10, level: 'All levels', suggest: [0, 3],
      desc: 'Easy rolling and stretching for rest days. It can ease soreness for a while; it does not speed muscle repair, so Forge barely counts it. Needs a foam roller.',
      sessions: [
        S('Legs', ['Quadriceps-SMR', 2, 45, 's', 10], ['Hamstring-SMR', 2, 45, 's', 10], ['Calves-SMR', 2, 45, 's', 10], ['Childs_Pose', 1, 60, 's', 5]),
        S('Hips', ['Piriformis-SMR', 2, 45, 's', 10], ['Adductor', 2, 45, 's', 10], ['Kneeling_Hip_Flexor', 2, 30, 's', 5], ['y_happy_baby', 1, 60, 's', 5]),
        S('After a run', ['Calves-SMR', 2, 60, 's', 10], ['Quadriceps-SMR', 2, 60, 's', 10], ['Standing_Soleus_And_Achilles_Stretch', 2, 30, 's', 5], ['90_90_Hamstring', 2, 30, 's', 5]),
        S('Full body', ['Quadriceps-SMR', 1, 45, 's', 10], ['Hamstring-SMR', 1, 45, 's', 10], ['Piriformis-SMR', 1, 45, 's', 10], ['Cat_Stretch', 1, 10, 'r', 5], ['Upper_Back_Stretch', 2, 30, 's', 5], ['Childs_Pose', 1, 60, 's', 5]),
      ],
    },
    // Exercises and reps are filled in live from your ladder levels (sixpack.js); these are only the slots.
    { id: 'sixpack', cat: 'Core', name: 'Six-Pack Builder', icon: '🍫', color: '#f5b83d', min: 14, level: 'Adapts to you', suggest: [1, 3, 5], desc: 'Eight weeks, three sessions a week. Four ab ladders (curl, leg raise, brace, obliques) that get harder each time you hit your reps and ease off when you miss.', sessions: Array.from({ length: 24 }, (_, i) => ({ t: 'Week ' + (Math.floor(i / 3) + 1) + ' · ' + ['Curl & lift', 'Brace & twist', 'Full core'][i % 3], items: [['Crunches', 3, 15, 'r', 45]] })) }
  );
  window.ADDON_IDS = Array.from(new Set(window.ADDONS.flatMap(p => p.sessions.flatMap(s => s.items.map(i => i[0])))));
})();

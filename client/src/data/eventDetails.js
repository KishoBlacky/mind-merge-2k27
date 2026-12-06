// Structured Mind Merge 2K27 event specifications keyed by event slug.
// Preserves exact details provided for each event; Cultural Group Dance continues using its existing content.

export const EVENT_DETAILS = {
  'business-auction': {
    overview: 'Management Simulation Game.',
    highlights: [
      { label: 'Team Size', value: '5 Members' },
      { label: 'Rounds', value: '3 Rounds' },
      { label: 'Virtual Money', value: '₹20,000' },
    ],
    teamEligibility: [
      '5 members per team.',
      'Team members cannot be changed once the event starts.',
    ],
    rounds: [
      {
        title: 'Round 1 – MCQ Screening Test',
        points: [
          'Collective MCQ test on business concepts, auction principles and logical reasoning.',
          'Teams will be shortlisted based on their performance.',
        ],
      },
      {
        title: 'Round 2 – Business Auction (Role Acquisition)',
        points: [
          'Shortlisted teams receive ₹20,000 virtual money.',
          'Teams participate in an open bidding process to acquire organizational roles.',
          'Available roles include CEO, Managers, Executives and other organizational positions.',
          'Each role has predefined base prices and performance ratings.',
          'Acquired roles cannot be exchanged or transferred.',
        ],
      },
      {
        title: 'Round 3 – Organizational Chart & Explanation',
        points: [
          'Teams must create an organizational chart using their acquired roles.',
          'Teams must explain their organizational structure directly to the coordinators within the allotted time.',
          'No formal presentation is required.',
        ],
      },
    ],
  },

  'business-quiz': {
    overview: 'Three-round business awareness, audio-visual recognition and corporate identification challenge.',
    highlights: [
      { label: 'Team Size', value: '2 Members' },
      { label: 'Round 1 & 2', value: '30 mins each' },
      { label: 'Total Rounds', value: '3 Rounds' },
    ],
    teamEligibility: [
      '2 members per team.',
      'Individual participation is not allowed.',
    ],
    rounds: [
      {
        title: 'Round 1 – Biz Bazaar (Brain Quiz)',
        points: [
          'Pen-and-paper quiz.',
          '30 questions within 30 minutes.',
          'Topics include mixed words, mismatched products, taglines and general business knowledge.',
        ],
      },
      {
        title: 'Round 2 – Media Mix',
        points: [
          'Audio-visual identification round.',
          '20 questions within 30 minutes.',
          'Topics include advertisements, logos, images and recent business trends.',
        ],
      },
      {
        title: 'Round 3 – Corporate Quest',
        points: [
          '25 questions.',
          'Identification of founders, business personalities and word patterns.',
          'One team member must complete a small assigned task before answering.',
          'Only the designated member can answer within the given time limit.',
        ],
      },
    ],
    timeLimits: [
      { label: 'Round 1 – Biz Bazaar', value: '30 minutes (30 questions)' },
      { label: 'Round 2 – Media Mix', value: '30 minutes (20 questions)' },
    ],
    rules: [
      'Participants must bring their own pens and stationery.',
      'Mobile phones, internet access and external help are strictly prohibited.',
      'Talking to other teams is not allowed.',
      'Answer sheets must be submitted immediately when time ends.',
    ],
  },

  'content-creation-poster-meme-creation': {
    overview: 'On-the-spot manual creative challenge aligned with Sustainable Development Goals (SDGs).',
    highlights: [
      { label: 'Team Size', value: '5 Members' },
      { label: 'Max Duration', value: '1 Hour' },
      { label: 'Work Mode', value: 'Manual Only' },
    ],
    teamEligibility: ['5 members per team.'],
    rounds: [
      {
        title: 'Topic & Theme',
        points: [
          'Topics will be announced on the spot.',
          'All topics will be aligned with Sustainable Development Goals (SDGs).',
        ],
      },
      {
        title: 'Mode & Materials',
        points: [
          'Strictly manual work only.',
          'Digital versions are not allowed.',
          'Required materials will be provided.',
        ],
      },
    ],
    timeLimits: [{ label: 'Maximum Duration', value: '1 hour' }],
    rules: [
      'Participants must complete their work within the allotted time.',
      "Judges' decision is final.",
    ],
  },

  'corporate-walk': {
    overview: 'Corporate runway showcase celebrating professional attire, poise and synchronized stage presence.',
    highlights: [
      { label: 'Team Size', value: '2 to 4 Members' },
      { label: 'Teams / College', value: 'Max 2 Teams' },
      { label: 'Performance', value: 'Max 2 mins' },
    ],
    teamEligibility: [
      'Maximum 2 teams per college.',
      '2 to 4 members per team.',
      'Corporate dress code is mandatory.',
    ],
    timeLimits: [
      { label: 'Performance Time', value: 'Maximum 2 minutes per team' },
      { label: 'BGM Submission Deadline', value: 'On or before 10:00 AM, 21st January' },
    ],
    rules: [
      'Corporate dress code is mandatory.',
      'Background music must be submitted on or before 10:00 AM, 21st January.',
    ],
  },

  adspark: {
    overview: 'Two-round creative brand building and advertisement scripting competition.',
    highlights: [
      { label: 'Team Size', value: '3 to 5 Members' },
      { label: 'Round 1 Prep / Pitch', value: '30m / 3m' },
      { label: 'Round 2 Prep / Pitch', value: '60m / 4m' },
    ],
    teamEligibility: [
      'Maximum 2 teams per college.',
      '3 to 5 members per team.',
      'College ID card is mandatory.',
      'Teams must report 30 minutes before the event.',
    ],
    rounds: [
      {
        title: 'Round 1 – Brand Building',
        points: [
          'Create a brand name, tagline, logo concept and posters for a randomly assigned product.',
          'Preparation time: 30 minutes.',
          'Presentation time: 3 minutes.',
        ],
      },
      {
        title: 'Round 2 – Ad Creation',
        points: [
          'Create a short advertisement script for TV, Instagram or Reels.',
          'Develop a marketing strategy covering Target Audience, Pricing and Product Positioning.',
          'Preparation time: 60 minutes.',
          'Presentation time: 4 minutes.',
        ],
      },
    ],
    timeLimits: [
      { label: 'Reporting Time', value: '30 minutes before the event' },
      { label: 'Round 1 Preparation', value: '30 minutes' },
      { label: 'Round 1 Presentation', value: '3 minutes' },
      { label: 'Round 2 Preparation', value: '60 minutes' },
      { label: 'Round 2 Presentation', value: '4 minutes' },
    ],
    rules: [
      'All content must be original.',
      'Plagiarism is strictly prohibited.',
      'Time limits must be strictly followed.',
    ],
  },

  'best-marketer': {
    overview: 'Competitive product preparation and live marketing pitch challenge.',
    highlights: [
      { label: 'Team Size', value: '2 to 4 Members' },
      { label: 'Prep Time', value: '45 mins' },
      { label: 'Pitch Time', value: '5 mins' },
    ],
    teamEligibility: [
      'Maximum 2 teams per college.',
      '2 to 4 members per team.',
    ],
    rounds: [
      {
        title: 'Event Format',
        points: [
          'Participants must prepare and pitch a product.',
          'Basic materials will be provided.',
        ],
      },
    ],
    timeLimits: [
      { label: 'Preparation Time', value: '45 minutes' },
      { label: 'Presentation Time', value: '5 minutes' },
    ],
    rules: [
      'Mobile phones and internet access are prohibited.',
      'External help is not allowed.',
      'Discussing with other teams is prohibited.',
      'Violation of these rules will lead to disqualification.',
    ],
  },

  'best-ceo': {
    overview: 'Individual executive leadership challenge testing business fundamentals, crisis strategy and rapid-fire presence.',
    highlights: [
      { label: 'Participation', value: 'Individual Only' },
      { label: 'Round 2 Prep / Pitch', value: '2m / 3m' },
      { label: 'Attire', value: 'Formal + Shoes' },
    ],
    teamEligibility: [
      'Individual participation only.',
      'Participants must report 15 minutes early.',
      'Formal attire is mandatory.',
      'Formal shoes are compulsory.',
    ],
    rounds: [
      {
        title: 'Round 1 – CEO Launchpad',
        points: [
          'Elimination MCQ test.',
          'Topics include business awareness, management fundamentals, logical reasoning and current affairs.',
        ],
      },
      {
        title: 'Round 2 – Boardroom Battle',
        points: [
          'Situation-based problem-solving round.',
          'Participants receive a random scenario chit.',
          'Preparation time: 2 minutes.',
          'Presentation time: 3 minutes.',
        ],
      },
      {
        title: 'Round 3 – Rapid Fire',
        points: [
          'Simulated boardroom question-and-answer session.',
          'Judges will act as the Board of Directors.',
          'Participants must provide immediate and concise answers.',
          'No preparation time.',
          'Skipping questions is not allowed.',
        ],
      },
    ],
    timeLimits: [
      { label: 'Reporting Time', value: '15 minutes early' },
      { label: 'Round 2 Preparation', value: '2 minutes' },
      { label: 'Round 2 Presentation', value: '3 minutes' },
      { label: 'Round 3 Preparation', value: 'No preparation time' },
    ],
  },

  'ipl-auction': {
    overview: 'Cricket analytics quiz and live franchise bidding war at the Nandha Engineering College campus.',
    highlights: [
      { label: 'Team Size', value: '3 Members' },
      { label: 'Squad Size', value: '12 Players' },
      { label: 'Max Overseas', value: '4 Players' },
    ],
    teamEligibility: [
      '3 members per team.',
      'Live auction at Nandha Engineering College campus.',
    ],
    rounds: [
      {
        title: 'Round 1 – IPL Quiz',
        points: [
          "Questions based on players' past performances.",
          'Includes MCQs, image-based questions and short factual questions.',
        ],
      },
      {
        title: 'Round 2 – Live Auction',
        points: [
          'Teams receive an allotted purse amount.',
          'Teams must participate in bidding for sets of players.',
        ],
      },
    ],
    rules: [
      'Each team must build a squad of 12 players.',
      'Maximum of 4 overseas players.',
    ],
  },
};

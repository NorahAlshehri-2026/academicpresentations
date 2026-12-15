/**
 * IELTS Speaking Studio: the question bank.
 *
 * Where the questions come from
 *   - The Part 1 frames on family, language learning, leisure, accommodation
 *     and daily routine, the Part 2 task on a country's most important
 *     product after oil, and the Part 3 discussion on education are adapted
 *     from the speaking-test pages the course designer supplied
 *     (December 2026): placeholders for the examiner were turned into plain
 *     questions and a few questions were opened up for discussion.
 *   - Everything else was written for this academy, for Saudi university
 *     students: everyday life, study, technology, energy, heritage and work.
 *
 * Part 3 follows the supplied test's shape: each Part 2 task has two or
 * three discussion topics, each with three to five questions. The examiner
 * takes the topics in turn and asks as many questions as the time allows.
 */

export type P1Topic = {
  id: string;
  title: string;
  /** what the examiner says to open the frame */
  lead: string;
  questions: string[];
};

export type Discussion = {
  /** how the examiner introduces the discussion topic */
  lead: string;
  /** three to five questions */
  questions: string[];
};

export type CueCard = {
  id: string;
  title: string; // "Describe ..."
  points: string[]; // "You should say:" points
  explain: string; // the final "and explain ..." line
  followUp: string[]; // the examiner's rounding-off questions
  theme: string; // the Part 3 heading
  /** how the examiner refers back to Part 2: "We've been talking about …" */
  about: string;
  part3: Discussion[];
};

// ---------------------------------------------------------------------------
// Part 1 · Introduction and interview
// ---------------------------------------------------------------------------

/** Part 1 opens with one of these, as the real test does. */
export const P1_OPENERS: P1Topic[] = [
  {
    id: "studies",
    title: "Your studies",
    lead: "Let's talk about what you do.",
    questions: [
      "Are you studying at the moment, or do you work?",
      "What are you studying, and why did you choose it?",
      "What do you find most challenging about your studies?",
      "What would you like to do when you finish studying?",
    ],
  },
  {
    id: "hometown",
    title: "Your hometown",
    lead: "Let's talk about your home town.",
    questions: [
      "Where is your hometown?",
      "What do you like most about living there?",
      "How has your hometown changed in recent years?",
      "Would you like to live somewhere else in the future? Why?",
    ],
  },
];

export const P1_TOPICS: P1Topic[] = [
  // ---- frames adapted from the supplied test pages
  {
    id: "family",
    title: "Family",
    lead: "Can we talk about your family?",
    questions: [
      "Do you have a large family or a small family?",
      "Can you tell me something about them?",
      "How much time do you manage to spend with members of your family?",
      "What sorts of things do you like to do together?",
    ],
  },
  {
    id: "languages",
    title: "Language learning",
    lead: "Let's go on to talk about learning English.",
    questions: [
      "How long have you been studying English?",
      "Where did you learn your English? What was it like?",
      "Is there anything you find especially difficult about learning English?",
      "What opportunities do you get to use English?",
      "How important is English to you? Why?",
    ],
  },
  {
    id: "leisure",
    title: "Leisure",
    lead: "Now let's move on to what you do in your spare time.",
    questions: [
      "Do you have any hobbies or interests? What are they?",
      "How did you become interested in them?",
      "What is there to do in your free time in your home town?",
      "How do you usually spend your holidays?",
      "Is there anywhere you would particularly like to visit? Why?",
    ],
  },
  {
    id: "accommodation",
    title: "Accommodation",
    lead: "Let's move on to talk about accommodation.",
    questions: [
      "Tell me about the kind of accommodation you live in.",
      "How long have you lived there?",
      "What do you like about living there?",
      "What sort of accommodation would you like to live in?",
    ],
  },
  {
    id: "routine",
    title: "Daily routine",
    lead: "Now let's talk about your daily routine.",
    questions: [
      "Are all your days the same?",
      "Tell me about your typical weekday and your typical weekend.",
      "What would you like to change in your daily routine?",
      "What is the balance of study and free time in your normal day?",
    ],
  },
  // ---- written for this academy
  {
    id: "phones",
    title: "Mobile phones",
    lead: "Now let's talk about mobile phones.",
    questions: [
      "How often do you use your mobile phone?",
      "What do you use your phone for most?",
      "Could you go a whole day without your phone?",
      "Do you think people spend too much time on their phones?",
    ],
  },
  {
    id: "reading",
    title: "Reading",
    lead: "Let's move on to talk about reading.",
    questions: [
      "Do you enjoy reading? What do you read?",
      "Do you prefer printed books or reading on a screen?",
      "Did you read much when you were younger?",
      "Is there a book you would like to read again?",
    ],
  },
  {
    id: "food",
    title: "Food and cooking",
    lead: "Now let's talk about food.",
    questions: [
      "What kind of food do you enjoy most?",
      "Can you cook? What can you make?",
      "Do you prefer eating at home or eating out?",
      "Is there a dish from your region that visitors should try?",
    ],
  },
  {
    id: "weather",
    title: "Weather",
    lead: "Let's go on to talk about the weather.",
    questions: [
      "What is the weather usually like where you live?",
      "Which season do you like best, and why?",
      "Does the weather change what you do in your free time?",
      "Would you like to live somewhere with a very different climate?",
    ],
  },
  {
    id: "transport",
    title: "Getting around",
    lead: "Now let's talk about how you get around.",
    questions: [
      "How do you usually travel to your university?",
      "How long does that journey take?",
      "Do you think public transport in your city is good enough?",
      "Would you like to cycle or walk more?",
    ],
  },
  {
    id: "friends",
    title: "Friends",
    lead: "Let's move on to talk about friends.",
    questions: [
      "Do you have many close friends?",
      "How do you usually spend time with your friends?",
      "Is it easy to make new friends at university?",
      "What makes someone a good friend?",
    ],
  },
  {
    id: "sport",
    title: "Sport and exercise",
    lead: "Now let's talk about sport and exercise.",
    questions: [
      "Do you do any sport or exercise?",
      "Did you play sports at school?",
      "Which sports are most popular in your country?",
      "Do you prefer watching sport or taking part?",
    ],
  },
  {
    id: "celebrations",
    title: "Celebrations",
    lead: "Let's go on to talk about celebrations.",
    questions: [
      "Which celebrations are most important in your family?",
      "How do you usually celebrate Eid?",
      "Do you like giving gifts?",
      "Have celebrations changed since you were a child?",
    ],
  },
  {
    id: "internet",
    title: "The internet",
    lead: "Now let's talk about the internet.",
    questions: [
      "What do you mostly use the internet for?",
      "Do you use the internet for your studies?",
      "Do you think you spend too much time online?",
      "What would life be like without the internet?",
    ],
  },
];

// ---------------------------------------------------------------------------
// Part 2 · Individual long turn, and Part 3 · Discussion
// ---------------------------------------------------------------------------

export const CUE_CARDS: CueCard[] = [
  // ---- adapted from the supplied test pages
  {
    id: "product",
    title: "Describe your country's most important product after oil.",
    points: ["what the product is", "where it is mainly found or produced", "how long it has been produced"],
    explain: "and explain why the product is so important to your country.",
    followUp: ["Is your country famous for this product?", "Which other products is your country famous for?"],
    theme: "Products, trade and the economy",
    about: "your country's most important product",
    // the supplied Part 2 page had no discussion of its own: written to follow it
    part3: [
      {
        lead: "Let's talk about what a country produces and sells.",
        questions: [
          "Why is it risky for a country to depend on one main product?",
          "Which industries do you think will grow fastest in your country in the next ten years?",
          "Is it better for a country to produce its own food and goods, or to import them?",
          "How does a successful local industry change the lives of the people who live near it?",
        ],
      },
      {
        lead: "Let's consider how people choose what to buy.",
        questions: [
          "Do people in your country prefer local products or imported ones? Why?",
          "How much does advertising influence what people buy?",
          "Should governments encourage people to buy locally made products?",
          "How might online shopping change local businesses in the future?",
        ],
      },
    ],
  },
  {
    id: "education",
    // the supplied discussion follows a Part 2 task about education: written to lead into it
    title: "Describe a school or college you have studied at.",
    points: ["where it is", "when you studied there", "what you studied"],
    explain: "and explain what you liked or disliked about studying there.",
    followUp: ["Would you recommend it to other students?", "Are you still in touch with anyone from there?"],
    theme: "Education",
    about: "education",
    part3: [
      {
        lead: "Let's talk about high schools and colleges in your country.",
        questions: [
          "Which high schools and colleges are the best in your country, and what makes them good?",
          "What makes some schools and colleges less successful than others?",
          "How much free time does a high school student have in your country?",
          "Do you think most parents influence which university their child will attend?",
          "Is it difficult for people without a college education to get good jobs where you live?",
        ],
      },
      {
        lead: "Let's consider the importance of education.",
        questions: [
          "Does education guarantee a good job?",
          "Should education be free?",
          "Why are there still people in the world who cannot read or write?",
          "Should women be encouraged to pursue education? Why or why not?",
        ],
      },
      {
        lead: "Let's consider the characteristics of a good student or teacher.",
        questions: [
          "What are the qualities of a good student?",
          "What skills separate strong students from weaker ones?",
          "What is your attitude towards cheating during tests and exams?",
          "What are the qualities of a good teacher?",
        ],
      },
    ],
  },
  // ---- written for this academy
  {
    id: "skill",
    title: "Describe a skill you would like to learn in the future.",
    points: ["what the skill is", "why you want to learn it", "how you would learn it"],
    explain: "and explain how this skill would help you in your life or career.",
    followUp: ["Do you think it will be difficult to learn?", "Do your friends have this skill?"],
    theme: "Skills and learning",
    about: "a skill you would like to learn",
    part3: [
      {
        lead: "Let's talk about the skills people need today.",
        questions: [
          "Which skills do you think young people need most today?",
          "What skills did your grandparents' generation need that are less useful now?",
          "Should schools teach more practical skills, such as managing money?",
          "How might the skills employers want change in the next twenty years?",
          "If machines can do more and more tasks, which human skills will stay valuable?",
        ],
      },
      {
        lead: "Let's consider how people learn new skills.",
        questions: [
          "Is it better to learn a skill from a teacher or from online videos?",
          "Some people say practice matters more than natural talent. Do you agree?",
          "Why do some adults stop learning new things?",
          "Should governments pay for adults to retrain when their jobs disappear?",
        ],
      },
    ],
  },
  {
    id: "technology",
    title: "Describe a piece of technology you use every day.",
    points: ["what it is", "when you started using it", "what you use it for"],
    explain: "and explain how your life would be different without it.",
    followUp: ["Do you think you use it too much?", "Would you buy a newer model?"],
    theme: "Technology in daily life",
    about: "a piece of technology you use",
    part3: [
      {
        lead: "Let's talk about how people use technology.",
        questions: [
          "Which piece of technology do people in your country depend on most?",
          "How has technology changed the way people communicate?",
          "Do older and younger people use technology differently?",
          "Does technology bring families closer together or push them apart?",
          "Should there be limits on how much time children spend on screens?",
        ],
      },
      {
        lead: "Let's consider the future of technology.",
        questions: [
          "Do you think artificial intelligence will make life easier or harder?",
          "Who should be responsible for protecting people's personal data?",
          "Is there a risk that people will rely on technology too much to think for themselves?",
          "How do you imagine people will use technology at home fifty years from now?",
        ],
      },
    ],
  },
  {
    id: "place",
    title: "Describe a place in your country you would recommend to a visitor.",
    points: ["where it is", "how you know about it", "what people can do there"],
    explain: "and explain why you would recommend it.",
    followUp: ["When is the best time to visit?", "Would you like to go there again?"],
    theme: "Tourism and heritage",
    about: "a place you would recommend to visitors",
    part3: [
      {
        lead: "Let's talk about tourism.",
        questions: [
          "What kinds of places do visitors to your country most want to see?",
          "Why do you think tourism has grown so much in recent years?",
          "Is it better to travel with a tour group or independently?",
          "What are the advantages and disadvantages of tourism for local people?",
          "How might tourism change in the future?",
        ],
      },
      {
        lead: "Let's consider how historical places are protected.",
        questions: [
          "How can a country protect its historical sites from damage?",
          "Should the number of visitors to famous sites be limited, even if it reduces income?",
          "Why do some tourists behave differently abroad from the way they behave at home?",
          "Can virtual reality ever replace the experience of actually visiting a place?",
        ],
      },
    ],
  },
  {
    id: "inspiring-person",
    title: "Describe a person who has inspired you in your studies.",
    points: ["who this person is", "how you know them", "what they did"],
    explain: "and explain why they inspired you.",
    followUp: ["Are you still in touch with this person?", "Have you ever told them?"],
    theme: "Role models and motivation",
    about: "a person who has inspired you",
    part3: [
      {
        lead: "Let's talk about role models.",
        questions: [
          "Who do young people in your country usually look up to?",
          "Are famous people good role models for young people?",
          "How important are parents as role models for their children?",
          "Has social media changed the kind of people that the young admire?",
          "Should successful people have a duty to act as role models?",
        ],
      },
      {
        lead: "Let's consider what motivates people to learn.",
        questions: [
          "Why do some students lose motivation at university?",
          "Is it more effective to praise students or to challenge them?",
          "Will online learning ever replace teachers in classrooms?",
          "How might the role of the teacher change as artificial intelligence develops?",
        ],
      },
    ],
  },
  {
    id: "problem",
    title: "Describe a time you solved a difficult problem.",
    points: ["what the problem was", "when it happened", "how you solved it"],
    explain: "and explain how you felt afterwards.",
    followUp: ["Did anyone help you?", "Would you solve it differently now?"],
    theme: "Problem-solving",
    about: "solving a difficult problem",
    part3: [
      {
        lead: "Let's talk about how people deal with problems.",
        questions: [
          "What kinds of problems do students most often face at university?",
          "Is it better to solve problems alone or with other people?",
          "Why do some people find it hard to ask for help?",
          "Do people learn more from their failures or from their successes?",
          "Do you think problem-solving is a skill or a talent?",
        ],
      },
      {
        lead: "Let's consider problem-solving in society.",
        questions: [
          "How do schools teach children to solve problems?",
          "What are the biggest problems that engineers will need to solve in the future?",
          "Can technology solve most of the world's problems, or does it create new ones?",
          "Why are some global problems, such as water shortages, so hard for countries to solve together?",
        ],
      },
    ],
  },
  {
    id: "teamwork",
    title: "Describe a project you worked on as part of a team.",
    points: ["what the project was", "who was in the team", "what your role was"],
    explain: "and explain whether the project was a success.",
    followUp: ["Do you enjoy working in teams?", "Would you work with the same people again?"],
    theme: "Teamwork and work",
    about: "working as part of a team",
    part3: [
      {
        lead: "Let's talk about working in teams.",
        questions: [
          "What makes a team work well together?",
          "In which jobs is teamwork most important?",
          "Why do some people prefer to work alone?",
          "Should team members be rewarded equally, even if some work harder?",
          "What are the challenges of working with people from different countries?",
        ],
      },
      {
        lead: "Let's consider leadership and the future of teamwork.",
        questions: [
          "Are leaders born or made?",
          "How has working from home changed the way teams work?",
          "Do competition and teamwork conflict with each other in the workplace?",
          "How might teams work when some of their members are AI systems?",
        ],
      },
    ],
  },
  {
    id: "environment",
    title: "Describe an environmental problem in the area where you live.",
    points: ["what the problem is", "what causes it", "who it affects"],
    explain: "and explain what could be done to solve it.",
    followUp: ["Do you do anything personally to help?", "Is the problem getting better or worse?"],
    theme: "Environment and energy",
    about: "an environmental problem",
    part3: [
      {
        lead: "Let's talk about protecting the environment.",
        questions: [
          "What do people in your country do in daily life to protect the environment?",
          "Why do some people not care about environmental problems?",
          "Should governments or individuals do more to protect the environment?",
          "Is recycling an effective solution, or does it only make people feel better?",
          "Is economic growth more important than protecting nature?",
        ],
      },
      {
        lead: "Let's consider the future of energy.",
        questions: [
          "How can countries that produce oil prepare for a future with renewable energy?",
          "Do you think solar energy will become the main source of power in desert countries?",
          "Could technologies such as green hydrogen or carbon capture change the future of energy?",
          "Why is it difficult for countries to agree on how to reduce carbon emissions?",
        ],
      },
    ],
  },
  {
    id: "article",
    title: "Describe a book or article that taught you something useful.",
    points: ["what it was", "how you found it", "what it was about"],
    explain: "and explain what you learned from it.",
    followUp: ["Would you recommend it to a friend?", "Do you read this kind of thing often?"],
    theme: "Reading and information",
    about: "something useful you read",
    part3: [
      {
        lead: "Let's talk about reading habits.",
        questions: [
          "What kinds of things do people in your country like to read?",
          "Do young people read less than they used to?",
          "Why do some people prefer podcasts or audiobooks to reading?",
          "Is reading fiction as valuable as reading non-fiction?",
          "Will printed newspapers disappear completely?",
        ],
      },
      {
        lead: "Let's consider information in the digital age.",
        questions: [
          "How can people tell whether information online is reliable?",
          "Should universities require students to read more academic articles?",
          "How does reading on screens change the way people concentrate?",
          "If AI can summarise any text in seconds, will people still need to read long books?",
        ],
      },
    ],
  },
  {
    id: "journey",
    title: "Describe a journey that took longer than you expected.",
    points: ["where you were going", "how you travelled", "why it took longer"],
    explain: "and explain how you felt about it.",
    followUp: ["Do you usually plan journeys carefully?", "Have you made that journey again?"],
    theme: "Transport and cities",
    about: "a journey you made",
    part3: [
      {
        lead: "Let's talk about getting around in cities.",
        questions: [
          "How do most people in your city travel to work or university?",
          "What are the main causes of traffic problems in cities?",
          "Why do many people prefer driving to using public transport?",
          "Should cities invest more in public transport or in roads?",
          "Is it better to live close to work, even if housing is more expensive?",
        ],
      },
      {
        lead: "Let's consider the future of travel.",
        questions: [
          "How has air travel changed the world?",
          "How will self-driving cars change the way people travel?",
          "Should city centres be closed to private cars?",
          "How might cities be designed differently if fewer people owned cars?",
        ],
      },
    ],
  },
  {
    id: "future-job",
    title: "Describe a job you would like to do in the future.",
    points: ["what the job is", "what the job involves", "what qualifications you need"],
    explain: "and explain why you would like to do this job.",
    followUp: ["Does anyone in your family do this job?", "Is it a popular job in your country?"],
    theme: "Careers and the future of work",
    about: "a job you would like to do",
    part3: [
      {
        lead: "Let's talk about choosing a career.",
        questions: [
          "What do young people consider when they choose a career?",
          "Which jobs are most respected in your country, and why?",
          "Is a high salary more important than job satisfaction?",
          "How important is it to have work experience before graduating?",
          "Is it common for people in your country to change careers?",
        ],
      },
      {
        lead: "Let's consider the future of work.",
        questions: [
          "Which jobs do you think artificial intelligence will replace?",
          "Will people still work five days a week in the future?",
          "Should people be encouraged to start their own businesses rather than look for employment?",
          "How can universities prepare students for jobs that do not exist yet?",
        ],
      },
    ],
  },
  {
    id: "presentation",
    title: "Describe a time you gave a presentation or spoke in front of a group.",
    points: ["what the occasion was", "what you talked about", "how you prepared"],
    explain: "and explain how you felt before and after it.",
    followUp: ["Would you like to do it again?", "What did your audience think?"],
    theme: "Public speaking",
    about: "speaking in front of a group",
    part3: [
      {
        lead: "Let's talk about speaking in public.",
        questions: [
          "On what kinds of occasions do people in your country speak in front of others?",
          "Why are many people nervous about speaking in public?",
          "What makes a speaker interesting to listen to?",
          "Should public speaking be taught at school?",
          "Which jobs require good public speaking skills?",
        ],
      },
      {
        lead: "Let's consider communication today.",
        questions: [
          "Are online presentations as effective as face-to-face ones?",
          "Is it more important for a speaker to be well prepared or to sound natural?",
          "Has social media made people better or worse at communicating in person?",
          "Can someone be a good leader without being a good speaker?",
        ],
      },
    ],
  },
  {
    id: "craft",
    title: "Describe a traditional craft or skill from your region.",
    points: ["what it is", "who practises it", "how you learned about it"],
    explain: "and explain why it is important to your region.",
    followUp: ["Have you ever tried it yourself?", "Do young people in your family know about it?"],
    theme: "Traditions and change",
    about: "a traditional craft from your region",
    part3: [
      {
        lead: "Let's talk about traditional crafts and skills.",
        questions: [
          "Which traditional skills are still common in your country today?",
          "Why is it important to keep traditional crafts alive?",
          "Are handmade products better than factory-made ones?",
          "Should governments support people who practise traditional skills?",
          "Does tourism help to protect traditional crafts, or does it turn them into souvenirs?",
        ],
      },
      {
        lead: "Let's consider how traditions change.",
        questions: [
          "How do children usually learn about their country's traditions?",
          "Do young people today value traditions as much as older people do?",
          "How can technology help to preserve traditions?",
          "Can a tradition change and still remain authentic?",
        ],
      },
    ],
  },
];

/** Every Part 3 question on a card, across its discussion topics. */
export const part3Questions = (c: CueCard) => c.part3.flatMap((d) => d.questions);

const mockInternships = [
  {
    id: 1,
    company: "TechNova",
    initials: "TN",
    role: "Python Developer Intern",
    category: "Software Development",
    location: "Hyderabad",
    mode: "Hybrid",
    type: "Full-time",
    stipend: 15000,
    duration: "3 Months",
    match: 96,
    posted: "2 days ago",
    skills: ["Python", "Django", "REST API", "SQL"],
    eligibility: "B.Tech / B.E. students",
    openings: 3,
    description:
      "Work with the backend development team to build APIs, develop Python applications, and support database integration.",
    responsibilities: [
      "Develop and maintain Python applications.",
      "Build and test REST APIs.",
      "Work with relational databases.",
      "Collaborate with developers on assigned projects."
    ],
    requirements: [
      "Good knowledge of Python.",
      "Understanding of SQL and databases.",
      "Basic knowledge of REST APIs.",
      "Familiarity with Git."
    ]
  },
  {
    id: 2,
    company: "DataSphere",
    initials: "DS",
    role: "Data Science Intern",
    category: "Data Science",
    location: "Bangalore",
    mode: "Remote",
    type: "Full-time",
    stipend: 20000,
    duration: "6 Months",
    match: 93,
    posted: "1 day ago",
    skills: ["Python", "Pandas", "NumPy", "Machine Learning"],
    eligibility: "B.Tech / B.Sc / M.Sc students",
    openings: 2,
    description:
      "Assist the data science team with data preparation, exploratory analysis, model development, and reporting.",
    responsibilities: [
      "Clean and preprocess datasets.",
      "Perform exploratory data analysis.",
      "Build basic machine learning models.",
      "Prepare visualizations and reports."
    ],
    requirements: [
      "Python programming knowledge.",
      "Understanding of Pandas and NumPy.",
      "Basic statistics knowledge.",
      "Interest in machine learning."
    ]
  },
  {
    id: 3,
    company: "CloudBridge",
    initials: "CB",
    role: "Full Stack Developer Intern",
    category: "Web Development",
    location: "Hyderabad",
    mode: "On-site",
    type: "Full-time",
    stipend: 12000,
    duration: "3 Months",
    match: 89,
    posted: "3 days ago",
    skills: ["React", "Node.js", "Express", "MongoDB"],
    eligibility: "Final-year undergraduate students",
    openings: 4,
    description:
      "Build responsive web applications using React and Node.js while learning about production software development.",
    responsibilities: [
      "Develop React components.",
      "Create backend APIs using Node.js.",
      "Integrate MongoDB databases.",
      "Test and debug application features."
    ],
    requirements: [
      "Knowledge of JavaScript.",
      "Basic React experience.",
      "Understanding of Node.js.",
      "Knowledge of HTML and CSS."
    ]
  },
  {
    id: 4,
    company: "InnovateAI",
    initials: "IA",
    role: "Machine Learning Intern",
    category: "Artificial Intelligence",
    location: "Pune",
    mode: "Remote",
    type: "Full-time",
    stipend: 18000,
    duration: "4 Months",
    match: 87,
    posted: "5 days ago",
    skills: ["Python", "Scikit-learn", "TensorFlow", "Pandas"],
    eligibility: "Students with Python and ML knowledge",
    openings: 2,
    description:
      "Support the AI team in preparing datasets, training machine learning models, and evaluating experiments.",
    responsibilities: [
      "Prepare and analyze datasets.",
      "Train and evaluate ML models.",
      "Document experiments.",
      "Assist with model optimization."
    ],
    requirements: [
      "Python programming.",
      "Machine learning fundamentals.",
      "Knowledge of data preprocessing.",
      "Basic statistics."
    ]
  },
  {
    id: 5,
    company: "FinEdge",
    initials: "FE",
    role: "Java Developer Intern",
    category: "Software Development",
    location: "Chennai",
    mode: "Hybrid",
    type: "Full-time",
    stipend: 16000,
    duration: "6 Months",
    match: 84,
    posted: "4 days ago",
    skills: ["Java", "Spring Boot", "MySQL", "REST API"],
    eligibility: "B.Tech / B.E. students",
    openings: 3,
    description:
      "Contribute to backend development and enterprise application features using Java and Spring Boot.",
    responsibilities: [
      "Develop Java backend services.",
      "Create REST API endpoints.",
      "Work with MySQL databases.",
      "Write unit tests and fix bugs."
    ],
    requirements: [
      "Core Java knowledge.",
      "Understanding of OOP concepts.",
      "Basic SQL knowledge.",
      "Interest in Spring Boot."
    ]
  },
  {
    id: 6,
    company: "PixelCraft",
    initials: "PC",
    role: "Frontend Developer Intern",
    category: "Web Development",
    location: "Remote",
    mode: "Remote",
    type: "Part-time",
    stipend: 10000,
    duration: "3 Months",
    match: 81,
    posted: "6 days ago",
    skills: ["HTML", "CSS", "JavaScript", "React"],
    eligibility: "Students with frontend projects",
    openings: 2,
    description:
      "Help create responsive interfaces and reusable components for modern web applications.",
    responsibilities: [
      "Develop responsive user interfaces.",
      "Build reusable React components.",
      "Fix UI issues.",
      "Collaborate with designers and developers."
    ],
    requirements: [
      "HTML and CSS.",
      "JavaScript fundamentals.",
      "Basic React knowledge.",
      "Responsive design understanding."
    ]
  },
  {
    id: 7,
    company: "SecureStack",
    initials: "SS",
    role: "Cloud Engineering Intern",
    category: "Cloud Computing",
    location: "Bangalore",
    mode: "On-site",
    type: "Full-time",
    stipend: 22000,
    duration: "6 Months",
    match: 78,
    posted: "1 week ago",
    skills: ["AWS", "Linux", "Docker", "Git"],
    eligibility: "Computer Science students",
    openings: 2,
    description:
      "Learn cloud infrastructure, deployment workflows, containerization, and application monitoring.",
    responsibilities: [
      "Assist with cloud infrastructure tasks.",
      "Work with Linux environments.",
      "Support containerized deployments.",
      "Document deployment procedures."
    ],
    requirements: [
      "Basic Linux knowledge.",
      "Understanding of networking.",
      "Interest in cloud platforms.",
      "Basic Git knowledge."
    ]
  },
  {
    id: 8,
    company: "GrowthLabs",
    initials: "GL",
    role: "Business Analyst Intern",
    category: "Business Analytics",
    location: "Mumbai",
    mode: "Hybrid",
    type: "Part-time",
    stipend: 12000,
    duration: "3 Months",
    match: 74,
    posted: "1 week ago",
    skills: ["Excel", "SQL", "Power BI", "Communication"],
    eligibility: "Undergraduate students",
    openings: 3,
    description:
      "Support business teams by analyzing data, preparing dashboards, and presenting insights.",
    responsibilities: [
      "Analyze business datasets.",
      "Prepare reports and dashboards.",
      "Identify trends and patterns.",
      "Present findings to the team."
    ],
    requirements: [
      "Excel knowledge.",
      "Basic SQL.",
      "Analytical thinking.",
      "Good communication skills."
    ]
  }
];

export default mockInternships;
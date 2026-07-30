/*export default [
    {
      name: "React",
      seedUrl: "https://react.dev/reference/react",
      allowedDomain: "react.dev",
      sourceType: "official_docs",
      maxPages: 100
    },
    {
      name: "Node.js",
      seedUrl: "https://nodejs.org/docs/latest/api/",
      allowedDomain: "nodejs.org",
      sourceType: "official_docs",
      maxPages: 100
    }
  ];*/
export default [
  // ==============================
  // Official Documentation
  // ==============================

  {
    name: "React",
    seedUrl: "https://react.dev/learn",
    allowedDomains: ["react.dev"],
    sourceType: "official_docs",
    crawlPolicy: {
      requestsPerSecond: 2,
      maxRetries: 3,
      retryDelay: 1000,
      maxPages: 20,
    },
  },

  {
    name: "Node.js",
    seedUrl: "https://nodejs.org/api/",
    allowedDomains: ["nodejs.org"],
    sourceType: "official_docs",
    crawlPolicy: {
      requestsPerSecond: 2,
      maxRetries: 3,
      retryDelay: 1000,
      maxPages: 5,
    },
  },

  {
    name: "Express",
    seedUrl: "https://expressjs.com/en/guide/routing.html",
    allowedDomains: ["expressjs.com"],
    sourceType: "official_docs",
    crawlPolicy: {
      requestsPerSecond: 2,
      maxRetries: 3,
      retryDelay: 1000,
      maxPages: 5,
    },
  },

  // {
  //   name: "MongoDB",
  //   seedUrl: "https://www.mongodb.com/docs/",
  //   allowedDomains: ["mongodb.com"],
  //   sourceType: "official_docs",
  //   crawlPolicy: {
  //     requestsPerSecond: 2,
  //     maxRetries: 3,
  //     retryDelay: 1000,
  //     maxPages: 700,
  //   },
  // },

  // {
  //   name: "Redis",
  //   seedUrl: "https://redis.io/docs/latest/",
  //   allowedDomains: ["redis.io"],
  //   sourceType: "official_docs",
  //   crawlPolicy: {
  //     requestsPerSecond: 2,
  //     maxRetries: 3,
  //     retryDelay: 1000,
  //     maxPages: 500,
  //   },
  // },

  // {
  //   name: "Docker",
  //   seedUrl: "https://docs.docker.com/",
  //   allowedDomains: ["docs.docker.com"],
  //   sourceType: "official_docs",
  //   crawlPolicy: {
  //     requestsPerSecond: 2,
  //     maxRetries: 3,
  //     retryDelay: 1000,
  //     maxPages: 600,
  //   },
  // },

  // {
  //   name: "Kubernetes",
  //   seedUrl: "https://kubernetes.io/docs/home/",
  //   allowedDomains: ["kubernetes.io"],
  //   sourceType: "official_docs",
  //   crawlPolicy: {
  //     requestsPerSecond: 1,
  //     maxRetries: 3,
  //     retryDelay: 1000,
  //     maxPages: 1000,
  //   },
  // },

  // {
  //   name: "Next.js",
  //   seedUrl: "https://nextjs.org/docs",
  //   allowedDomains: ["nextjs.org"],
  //   sourceType: "official_docs",
  //   crawlPolicy: {
  //     requestsPerSecond: 2,
  //     maxRetries: 3,
  //     retryDelay: 1000,
  //     maxPages: 600,
  //   },
  // },

  // {
  //   name: "TypeScript",
  //   seedUrl: "https://www.typescriptlang.org/docs/",
  //   allowedDomains: ["typescriptlang.org"],
  //   sourceType: "official_docs",
  //   crawlPolicy: {
  //     requestsPerSecond: 2,
  //     maxRetries: 3,
  //     retryDelay: 1000,
  //     maxPages: 500,
  //   },
  // },

  // {
  //   name: "Python",
  //   seedUrl: "https://docs.python.org/3/",
  //   allowedDomains: ["docs.python.org"],
  //   sourceType: "official_docs",
  //   crawlPolicy: {
  //     requestsPerSecond: 2,
  //     maxRetries: 3,
  //     retryDelay: 1000,
  //     maxPages: 700,
  //   },
  // },

  // {
  //   name: "MDN",
  //   seedUrl: "https://developer.mozilla.org/en-US/docs/Web",
  //   allowedDomains: ["developer.mozilla.org"],
  //   sourceType: "official_docs",
  //   crawlPolicy: {
  //     requestsPerSecond: 1,
  //     maxRetries: 3,
  //     retryDelay: 1000,
  //     maxPages: 1000,
  //   },
  // },

  // {
  //   name: "Tailwind CSS",
  //   seedUrl: "https://tailwindcss.com/docs",
  //   allowedDomains: ["tailwindcss.com"],
  //   sourceType: "official_docs",
  //   crawlPolicy: {
  //     requestsPerSecond: 2,
  //     maxRetries: 3,
  //     retryDelay: 1000,
  //     maxPages: 400,
  //   },
  // },

  // {
  //   name: "Vite",
  //   seedUrl: "https://vite.dev/guide/",
  //   allowedDomains: ["vite.dev"],
  //   sourceType: "official_docs",
  //   crawlPolicy: {
  //     requestsPerSecond: 2,
  //     maxRetries: 3,
  //     retryDelay: 1000,
  //     maxPages: 300,
  //   },
  // },

  // // ==============================
  // // Engineering Blogs
  // // ==============================

  // {
  //   name: "Engineering at Meta",
  //   seedUrl: "https://engineering.fb.com/",
  //   allowedDomains: ["engineering.fb.com"],
  //   sourceType: "engineering_blog",
  //   crawlPolicy: {
  //     requestsPerSecond: 1,
  //     maxRetries: 3,
  //     retryDelay: 1000,
  //     maxPages: 300,
  //   },
  // },

  // {
  //   name: "Netflix TechBlog",
  //   seedUrl: "https://netflixtechblog.com/",
  //   allowedDomains: ["netflixtechblog.com"],
  //   sourceType: "engineering_blog",
  //   crawlPolicy: {
  //     requestsPerSecond: 1,
  //     maxRetries: 3,
  //     retryDelay: 1000,
  //     maxPages: 300,
  //   },
  // },

  // {
  //   name: "Uber Engineering",
  //   seedUrl: "https://www.uber.com/blog/engineering/",
  //   allowedDomains: ["uber.com"],
  //   sourceType: "engineering_blog",
  //   crawlPolicy: {
  //     requestsPerSecond: 1,
  //     maxRetries: 3,
  //     retryDelay: 1000,
  //     maxPages: 300,
  //   },
  // },

  // {
  //   name: "Cloudflare Blog",
  //   seedUrl: "https://blog.cloudflare.com/",
  //   allowedDomains: ["blog.cloudflare.com"],
  //   sourceType: "engineering_blog",
  //   crawlPolicy: {
  //     requestsPerSecond: 1,
  //     maxRetries: 3,
  //     retryDelay: 1000,
  //     maxPages: 400,
  //   },
  // },

  // {
  //   name: "Google Developers Blog",
  //   seedUrl: "https://developers.googleblog.com/",
  //   allowedDomains: ["developers.googleblog.com"],
  //   sourceType: "engineering_blog",
  //   crawlPolicy: {
  //     requestsPerSecond: 1,
  //     maxRetries: 3,
  //     retryDelay: 1000,
  //     maxPages: 400,
  //   },
  // },

  // // ==============================
  // // Educational Blogs
  // // ==============================

  // {
  //   name: "freeCodeCamp",
  //   seedUrl: "https://www.freecodecamp.org/news/",
  //   allowedDomains: ["freecodecamp.org"],
  //   sourceType: "educational",
  //   crawlPolicy: {
  //     requestsPerSecond: 1,
  //     maxRetries: 3,
  //     retryDelay: 1000,
  //     maxPages: 500,
  //   },
  // },

  // {
  //   name: "CSS-Tricks",
  //   seedUrl: "https://css-tricks.com/",
  //   allowedDomains: ["css-tricks.com"],
  //   sourceType: "educational",
  //   crawlPolicy: {
  //     requestsPerSecond: 1,
  //     maxRetries: 3,
  //     retryDelay: 1000,
  //     maxPages: 400,
  //   },
  // },
];

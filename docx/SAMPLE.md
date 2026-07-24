developer-knowledge-search-engine/
│
├── docs/ # All your markdown docs (PRD, ROADMAP, etc.)
│ ├── PRD.md
│ ├── ROADMAP.md
│ ├── SYSTEM_ARCHITECTURE.md
│ ├── TECH_STACK.md
│ ├── CRAWLER.md
│ ├── TEXT_PROCESSING.md
│ ├── INDEXING.md
│ ├── RANKING.md
│ ├── DATABASE.md
│ └── SEARCH_API.md
│
├── sample-data/ # STEP 1 — your hand-collected documents
│ ├── doc1-react-useeffect.json
│ ├── doc2-mdn-array-methods.json
│ ├── doc3-docker-networking.json
│ └── ... (15-20 files, one per document)
│
├── src/ # All your actual code lives here for now
│ │ (splits into services/ later, once crawler exists)
│ │
│ ├── textProcessing/ # STEP 2
│ │ ├── normalize.js
│ │ ├── tokenize.js
│ │ ├── stopwords.js
│ │ ├── stem.js
│ │ └── pipeline.js # combines all the above — used by BOTH indexing and search
│ │
│ ├── indexing/ # STEP 3
│ │ ├── buildIndex.js # reads sample-data/, builds the inverted index
│ │ ├── invertedIndex.json # OUTPUT — your actual index, saved to a file for now
│ │ └── indexUtils.js
│ │
│ ├── ranking/ # STEP 4
│ │ ├── tfidf.js
│ │ └── bm25.js # add this after TF-IDF works
│ │
│ ├── search/ # STEP 5
│ │ └── search.js # query → pipeline → index lookup → ranking → results
│ │
│ └── loadData.js # loads sample-data/\*.json into memory (temporary stand-in for MongoDB)
│
├── scripts/ # Small runnable scripts to TEST each step manually
│ ├── testPipeline.js # run pipeline.js on one doc, print output, eyeball it
│ ├── testIndex.js # print the whole inverted index, check terms by hand
│ ├── testScoring.js # run TF-IDF on one query, compare to your hand calculation
│ └── runSearch.js # type a query, see ranked results in the terminal
│
├── tests/ # Proper unit tests (add once scripts/ prove things work)
│ ├── pipeline.test.js
│ ├── invertedIndex.test.js
│ └── tfidf.test.js
│
├── package.json
└── README.md

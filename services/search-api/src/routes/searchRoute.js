import { Router } from "express";
import searchController from "../controllers/searchController.js";

const SearchRouter = Router();

/**
 * GET /api/v1/search
 *
 * Query parameters:
 *   q (required):        search query string
 *   page (optional):     pagination page number (default: 1)
 *   limit (optional):    results per page (default: 10, max: 50)
 *   sourceType (optional): filter by source type (official_docs, engineering_blog, educational)
 *   sort (optional):     sort order (relevance, freshness; default: relevance)
 */
SearchRouter.get("/search", searchController);

export default SearchRouter;

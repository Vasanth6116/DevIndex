import RawPage from "../db/models/RawPage.js";
export async function saveRawPage(pageData) {
  // Check if page already exists
  const existingPage = await RawPage.findOne({
    url: pageData.url,
  });

  // -------------------------------------------------
  // First crawl of this page
  // -------------------------------------------------
  if (!existingPage) {
    pageData.crawlAttempts = 1;

    const createdPage = await RawPage.create(pageData);

    return {
      status: "created",
      page: createdPage,
    };
  }

  // Increment crawl attempts for every subsequent crawl
  pageData.crawlAttempts = existingPage.crawlAttempts + 1;

  // -------------------------------------------------
  // Page exists but content has NOT changed
  // -------------------------------------------------
  if (existingPage.contentHash === pageData.contentHash) {
    Object.assign(existingPage, {
      httpStatus: pageData.httpStatus,
      etag: pageData.etag,
      lastModifiedHeader: pageData.lastModifiedHeader,
      crawledAt: pageData.crawledAt,
      crawlAttempts: pageData.crawlAttempts,
      lastCrawlError: pageData.lastCrawlError,
    });

    await existingPage.save();

    return {
      status: "unchanged",
      page: existingPage,
    };
  }

  // -------------------------------------------------
  // Content has changed
  // -------------------------------------------------
  const updatedPage = await RawPage.findOneAndUpdate(
    { url: pageData.url },
    {
      ...pageData,
      crawlAttempts: pageData.crawlAttempts,
    },
    {
      returnDocument: "after",
    },
  );

  return {
    status: "updated",
    page: updatedPage,
  };
}

export async function findByUrl(url) {
  return await RawPage.findOne({ url });
}

export async function markUnchanged(url) {
  const page = await RawPage.findOne({ url });

  if (!page) {
    return null;
  }

  page.crawledAt = new Date();
  page.crawlAttempts += 1;
  page.lastCrawlError = null;

  await page.save();

  return page;
}

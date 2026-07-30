function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function retryRequest(operation, maxRetries, retryDelay) {
  let lastError;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;

      console.log(`[Retry ${attempt}/${maxRetries}] ${error.message}`);

      if (attempt < maxRetries) {
        await sleep(retryDelay);
      }
    }
  }

  throw lastError;
}

// /*
//     Resonsibility: given a url download the html and return
//     input : url
//     return: html page
// */
// import axios from "axios";
// export async function fetchPage(url) {
//   try {
//     const response = await axios.get(url, {
//       headers: {
//         "User-Agent":
//           "DevIndexBot/0.1 (learning project; contact: vasanthjayaraman6@gmail.com)",
//       },
//       timeout: 10000,
//     });
//     return {
//       success: true,
//       url,
//       html: response.data,
//       status: response.status,
//       headers: response.headers,
//     };
//   } catch (error) {
//     return {
//       success: false,
//       url,
//       status: error.response?.status || null,
//       error: error.message,
//     };
//   }
// }
// import axios from "axios";

// export async function fetchPage(url) {
//   const response = await axios.get(url, {
//     headers: {
//       "User-Agent":
//         "DevIndexBot/0.1 (learning project; contact: vasanthjayaraman6@gmail.com)",
//     },
//     timeout: 10000,
//   });

//   return {
//     url,
//     rawHtml: response.data,
//     httpStatus: response.status,
//     headers: response.headers,
//   };
// }
import axios from "axios";

export async function fetchPage(
  url,
  { etag = null, lastModified = null } = {},
) {
  const headers = {
    "User-Agent":
      "DevIndexBot/0.1 (learning project; contact: vasanthjayaraman6@gmail.com)",
  };

  // -------------------------------
  // Conditional Request Headers
  // -------------------------------

  if (etag) {
    headers["If-None-Match"] = etag;
  }

  if (lastModified) {
    headers["If-Modified-Since"] = lastModified;
  }

  const response = await axios.get(url, {
    headers,
    timeout: 10000,

    // Don't throw for 304
    validateStatus: (status) =>
      (status >= 200 && status < 300) || status === 304,
  });

  return {
    url,
    rawHtml: response.status === 304 ? null : response.data,
    httpStatus: response.status,
    headers: response.headers,
  };
}

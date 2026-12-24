// This file contains the Path class.
// -----------------------------------------------------------------------------

/**
 * Path represents the path and query components of a URL.
 */
class Path {
    /**
     * Parses the path and query components from a URL string.
     *
     * @param {string} url - The URL to be parsed.
     *
     * @returns {string} - Concatenation of the path and query components of the
     * given URL.
     */
    static parse(url) {
        const uri = new URL(url);
        return uri.pathname + uri.search;
    }

    /**
     * Reports whether a URL belongs to a YouTube page.
     *
     * @param {string} url - The URL to be checked.
     *
     * @returns {boolean} - Whether the content script runs on the given URL.
     */
    static isYouTube(url) {
        return /^https?:\/\/([^/?#]+\.)?youtube\.com\//.test(url);
    }

    /**
     * Invokes the given callback with the path and query components of the
     * current YouTube page, or null if the current tab is not a YouTube page.
     *
     * @param {*} callback - Function to be called with the page.
     */
    static get(callback) {
        const wrapper = (tabs) => {
            if (tabs.length > 0) {
                const url = tabs[0].url;
                const page = Path.isYouTube(url) ? Path.parse(url) : null;
                callback(page);
            } else {
                Logger.info("Failed to retrieve the URL of the current YouTube page.");
            }
        }

        chrome.tabs.query({active: true, currentWindow: true}, wrapper);
    }
}

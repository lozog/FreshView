// This script implements the Video class.
// -----------------------------------------------------------------------------

// Video represents a YouTube video.
class Video {
    // Constructs a new Video from the given HTML element.
    constructor(element) {
        this.element = element;
        // Videos in a grid are wrapped in a cell which must also be hidden to avoid leaving a gap.
        this.container = element.closest("ytd-rich-item-renderer") || element;
        this.id = undefined;
        this.title = undefined;
        this.viewed = undefined;
    }

    // -------------------------------------------------------------------------

    // Returns the ID of the YouTube URL associated with this Video.
    deriveURL() {
        // List of selectors that could match hyperlink tags associated with this Video.
        const selectors = [
            // YouTube's public /watch?v=<id> URL format is far more stable than any internal CSS class or id —
            // external links and bookmarks depend on it, so it survives redesigns that rename internal classes.
            ':scope a[href*="/watch?v="]',
            ":scope a#video-title.yt-simple-endpoint.style-scope.ytd-grid-video-renderer",  // Home tab of Channel page
            ":scope a#video-title-link.yt-simple-endpoint.style-scope",                     // Videos tab of Channel page
            ":scope a.yt-simple-endpoint.style-scope.ytd-playlist-video-renderer",          // Playlist page
            ":scope a.yt-simple-endpoint.style-scope.ytd-playlist-panel-video-renderer",    // Playlist panel
            ":scope a.yt-simple-endpoint.style-scope.ytd-compact-video-renderer",           // Recommendations (OLD, possibly no longer needed)
            ":scope a#video-title.yt-simple-endpoint.style-scope.ytd-video-renderer",       // Search
            // "Lockup" video card family (Home, Recommendations, etc.) has renamed this title link's class at
            // least three times (ytLockupMetadataViewModelTitle, yt-lockup-metadata-view-model-wiz__title,
            // yt-lockup-view-model__title); match on the stable "lockup"+"title" substrings instead.
            ':scope a[class*="lockup" i][class*="title" i]',
        ].join(", ");

        // Find every hyperlink tag that could be associated with this Video. Several of the selectors above are
        // expected to match more than one legitimate hyperlink (e.g. both the thumbnail and title links); that's
        // fine as long as they agree on the Video ID. If they don't agree, a broadened selector is likely matching
        // an unrelated element, so surface that loudly instead of silently trusting the first match.
        const regex = /v=([a-zA-Z0-9_\-]+)/;
        const hyperlinks = Array.from(this.element.querySelectorAll(selectors));
        if (hyperlinks.length === 0) {
            Logger.warning("Video.deriveURL(): failed to find hyperlink element for Video", this.element, ".");
            return undefined;
        }

        // Extract the relative Video URL from each candidate hyperlink's YouTube URL.
        // TODO: Use a positive lookbehind assertion instead of a capture group.
        const ids = hyperlinks.map(hyperlink => {
            const href = hyperlink.getAttribute("href");
            const match = href && href.match(regex);
            return match ? match[1] : undefined;
        });

        if (new Set(ids).size > 1) {
            Logger.warning("Video.deriveURL(): candidate hyperlinks disagree on Video ID", ids, "for Video", this.element, "; using the first.");
        }

        const id = ids[0];
        if (id === undefined) {
            Logger.warning("Video.deriveURL(): failed to find relative Video URL for Video", this.element, ".");
            return undefined;
        }
        return id;
    }

    // Returns a hierarchical path to the HTML element associated with this Video.
    derivePath() {
        let path = "/";
        // Iterate from the HTML node associated with this Video to the root HTML node.
        for (let node = this.element; node.id !== undefined; node = node.parentNode) {
            // The current HTML node can be identified relative to its parent HTML node by its NodeList index.
            let index = 0;
            for (let sib = node.previousSibling; sib !== null; sib = sib.previousSibling) {
                ++index;
            }
            // Prepend the index to the hierarchical path.
            path = "/" + index + path;
        }
        return path;
    }

    // Fetches the ID of this Video.
    fetchID() {
        const url = this.deriveURL();
        const path = this.derivePath();
        const legal = url && path;
        this.id = legal ? path + url : undefined;
        return this.id;
    }

    // Returns the ID of this Video.
    getID() {
        return this.id || this.fetchID();
    }

    // Fetches the title of this Video.
    fetchTitle() {
        // Find every title tag that could be associated with this Video.
        const selectors = [
            ":scope #video-title[title]",
            // "Lockup" video card family; this title link's class has been renamed at least three times, so match
            // on the stable "lockup"+"title" substrings instead of one exact class name (see deriveURL() above).
            ':scope a[class*="lockup" i][class*="title" i]',
        ].join(",");

        const titleElements = Array.from(this.element.querySelectorAll(selectors));
        if (titleElements.length === 0) {
            Logger.warning("Video.fetchTitle(): failed to find title element for Video", this.element, ".");
            return undefined;
        }

        // These selectors are expected to match at most one legitimate title element per Video; if the broadened
        // "lockup" selector above ever also matches something else (e.g. a channel name styled similarly), the
        // candidates will disagree on title text, so surface that loudly instead of silently trusting the first.
        const titles = titleElements.map(element => element.getAttribute("title") || element.textContent.trim());
        if (new Set(titles).size > 1) {
            Logger.warning("Video.fetchTitle(): candidate title elements disagree", titles, "for Video", this.element, "; using the first.");
        }

        this.title = titles[0];
        return this.title;
    }

    // Returns the title of this Video.
    getTitle() {
        return this.title || this.fetchTitle();
    }

    // Returns the view state of this Video.
    getViewed(threshold) {
        // List of selectors that could match the progress bar associated with this Video.
        const selectors = [
            "div#progress.style-scope.ytd-thumbnail-overlay-resume-playback-renderer",  // legacy Polymer renderer
            // Newer renderers (Recommendations, own playlists, Home, etc.) each generate their own class name for
            // this element, but all of them so far share the "ThumbnailOverlay...Progress..." substrings, so match
            // on that instead of the exact, renderer-specific class name. These renderers nest a "track" div
            // (no inline style) around the actual filled "segment" div (which has the inline width % that we
            // need), and both match the substrings above, so require the inline width style too to land on the
            // segment rather than its wrapping track.
            'div[class*="ThumbnailOverlay" i][class*="Progress" i][style*="width"]',
        ].join(", ");

        // Find every progress bar tag that could be associated with this Video.
        const bars = Array.from(this.element.querySelectorAll(selectors));
        if (bars.length === 0) {
            Logger.debug("Video.fetchViewed(): failed to find bar element for Video", this.element, ".");
            return undefined;
        }

        // These selectors are expected to match at most one legitimate progress bar per Video; if a broadened
        // selector above ever also matches an unrelated element (e.g. a wrapping "track" div we didn't anticipate),
        // the candidates will disagree on progress, so surface that loudly instead of silently trusting the first.
        const progresses = bars.map(bar => parseInt(bar.style.width.slice(0, -1), 10));
        if (new Set(progresses).size > 1) {
            Logger.warning("Video.getViewed(): candidate progress bars disagree", progresses, "for Video", this.element, "; using the first.");
        }

        // Determine whether the Video's progress surpasses the progress threshold.
        this.viewed = progresses[0] >= threshold;
        return this.viewed;
    }

    // -------------------------------------------------------------------------

    // Hides this Video. See css/injection.css for the associated style rule.
    hide() {
        this.container.setAttribute("data-freshview-hidden", "");
    }

    // Shows this Video.
    show() {
        this.container.removeAttribute("data-freshview-hidden");
    }
}
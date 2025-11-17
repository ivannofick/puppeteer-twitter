import fs from "fs";
import puppeteer from "puppeteer-core";
import * as chromeLauncher from "chrome-launcher";

// ------------------------------
// Sanitize Cookies (fix sameSite + invalid fields)
// ------------------------------
function sanitizeCookies(cookies) {
    return cookies.map(c => {
        const clean = {
            name: c.name,
            value: c.value,
            domain: c.domain,
            path: c.path || "/",
            secure: !!c.secure,
            httpOnly: !!c.httpOnly,
        };

        const map = {
            "no_restriction": "None",
            "unspecified": "Lax",
            "": "Lax",
            "None": "None",
            "Lax": "Lax",
            "Strict": "Strict"
        };
        clean.sameSite = map[c.sameSite] || "Lax";

        if (c.expirationDate) {
            clean.expires = Math.floor(c.expirationDate);
        }

        return clean;
    });
}

// ------------------------------
// Launch Real Chrome
// ------------------------------
async function launchRealChrome() {
    const chrome = await chromeLauncher.launch({
        chromeFlags: [
            "--disable-gpu",
            "--no-sandbox",
            "--disable-dev-shm-usage"
        ]
    });

    const browserURL = `http://localhost:${chrome.port}`;
    return puppeteer.connect({ browserURL });
}

// ------------------------------
// Start Bot
// ------------------------------
async function start() {
    console.log("🚀 Launching Chrome…");

    const browser = await launchRealChrome();
    const page = await browser.newPage();

    await page.setUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
    );

    // Load Cookies
    const rawCookies = JSON.parse(fs.readFileSync("cookies.json", "utf-8"));
    const cleanCookies = sanitizeCookies(rawCookies);

    console.log("🍪 Injecting Cookies…");
    await page.setCookie(...cleanCookies);

    // Open DM page
    await page.goto("https://x.com/messages", {
        waitUntil: "networkidle2"
    });

    console.log("🔥 Login success via cookies!");
    console.log("📡 DM Listener Activated…");

    // ------------------------------
    // Listen Realtime DM
    // ------------------------------
    page.on("response", async (res) => {
        try {
            const url = res.url();
            // Realtime DM endpoints
            if (
                url.includes("/dm/") ||
                url.includes("/dm/inbox_initial_state")
                // url.includes("dm_event") ||
                // url.includes("direct_messages") ||
                // url.includes("conversation") ||
                // url.includes("1.1") ||
                // url.includes("2/")
            ) {
                const text = await res.text();
                if (!text) return;
                
                if (text.includes("message_data")) {
                    try {
                        
                        const json = JSON.parse(text);
                        const entriesData = json.inbox_initial_state.entries;
                        for (const entry of entriesData.filter(obj => obj.hasOwnProperty('message'))) {

                            // console.log("json", entry.message.message_data)
                            console.log("json", entry.message   )
                        }
                    } catch (error) {
                        console.log("ini error di dalam message_data", error)
                    }
                    // fs.writeFile('output.json', text, (err) => {
                    //     if (err) {
                    //         console.error('Error writing file:', err);
                    //     } else {
                    //         console.log('Data has been written to output.json');
                    //     }
                    // });
                }
            }
        } catch (err) {
            // console.log("error", err)
        }
    });

    // ------------------------------
    // Load DM Inbox (DM lama)
    // ------------------------------
    page.on("response", async (res) => {
        try {
            const url = res.url();

            if (url.includes("DMInboxQuery")) {
                const text = await res.text();
                const json = JSON.parse(text);

                console.log("\n📥 DM LAMA TERDETEKSI");
                console.dir(json, { depth: null });
            }
        } catch (err) { }
    });
}

start();

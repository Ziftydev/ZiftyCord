// pack-css.js - plugins made only of CSS. Great ones to copy when you're learning!
// Each is: id, name, category, description, css, options
{
  const add = Ziftycord.cssPlugin.bind(Ziftycord);

  // Shortcuts for the bits of Discord we style
  const MSG = 'li[id^="chat-messages-"]';        // a whole message
  const TEXT = '[id^="message-content-"]';       // what it says
  const NAME = '[id^="message-username-"]';      // who said it
  const MEDIA = '[id^="message-accessories-"]';  // pictures, videos, embeds
  const AVATAR = `${MSG} img[class*="avatar"]`;
  const EMOJI = `${TEXT} img[data-type="emoji"]`;
  const BOX = '[class*="channelTextArea"]';      // where you type
  const SERVERS = '[data-list-id="guildsnav"]';
  const SERVERBAR = 'nav:has([data-list-id="guildsnav"])';
  const CHANNELS = '[class*="sidebarList_"]';
  const CHANNEL = '[data-list-item-id^="channels___"]';
  const MEMBERS = '[class*="membersWrap"]';
  const MEMBER = '[data-list-item-id^="members-"]';
  const hide = (...s) => `${s.join(", ")} { display: none !important; }`;
  const range = (key, label, min, max, def, step) => [{ key, label, type: "range", min, max, default: def, step }];
  const color = (key, label, def) => [{ key, label, type: "color", default: def }];

  // ---------------- Text ----------------
  add("text-size", "Text size", "Text", "Make messages bigger or smaller.", (o) => `${TEXT} { font-size: ${o("size")}px !important; line-height: 1.4 !important; }`, range("size", "Size", 10, 34, 20));
  add("line-space", "Roomy lines", "Text", "More space between lines.", (o) => `${TEXT} { line-height: ${o("gap")} !important; }`, range("gap", "Space", 1, 3, 1.8, 0.1));
  add("letter-space", "Spaced letters", "Text", "Spreads the letters out.", (o) => `${TEXT} { letter-spacing: ${o("gap")}px !important; }`, range("gap", "Space", 0, 8, 2, 0.5));
  add("easy-read", "Easy reading", "Text", "A clearer font with extra spacing, handy for dyslexia.", `${TEXT} { font-family: "OpenDyslexic", "Comic Sans MS", Verdana, sans-serif !important; letter-spacing: .04em; word-spacing: .14em; line-height: 1.6 !important; }`);
  add("font-swap", "Chat font", "Text", "Changes the font of messages.", (o) => `${TEXT} { font-family: "${o("font")}", sans-serif !important; }`, [{ key: "font", label: "Font", type: "select", default: "Comic Sans MS", choices: ["Comic Sans MS", "Consolas", "Georgia", "Impact", "Segoe Print", "Segoe Script", "Courier New", "Papyrus", "Arial Black", "Bahnschrift", "Times New Roman"] }]);
  add("hacker-text", "Hacker text", "Text", "Glowing green terminal messages.", `${TEXT} { font-family: Consolas, monospace !important; color: #5dff8f !important; text-shadow: 0 0 8px #18c55a; }`);
  add("neon-text", "Neon text", "Text", "Messages glow like a sign.", (o) => `${TEXT} { color: #fff !important; text-shadow: 0 0 4px ${o("c")}, 0 0 12px ${o("c")}; }`, color("c", "Glow", "#ff2fd0"));
  add("gradient-text", "Gradient text", "Text", "Messages fade between two colours.", (o) => `${TEXT} > span { background: linear-gradient(90deg, ${o("a")}, ${o("b")}); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }`, [...color("a", "From", "#ff8a5c"), ...color("b", "To", "#8b7cff")]);
  add("text-colour", "Text colour", "Text", "Every message in one colour.", (o) => `${TEXT} { color: ${o("c")} !important; }`, color("c", "Colour", "#ffd9a0"));
  add("text-shadow", "Text shadow", "Text", "A dark edge, good with background pictures.", `${TEXT}, ${NAME} { text-shadow: 0 1px 3px #000, 0 0 2px #000; }`);
  add("bold-chat", "Bold chat", "Text", "Makes all messages bold.", `${TEXT} { font-weight: 700 !important; }`);
  add("shouty", "Shouty mode", "Text", "EVERYONE LOOKS LIKE THEY'RE SHOUTING.", `${TEXT} { text-transform: uppercase; }`);
  add("quiet", "Quiet mode", "Text", "everyone types in lowercase.", `${TEXT} { text-transform: lowercase; }`);
  add("link-line", "Underline links", "Text", "Links are always underlined.", `${TEXT} a { text-decoration: underline !important; text-underline-offset: 3px; }`);
  add("link-pill", "Link pills", "Text", "Links become little buttons.", `${TEXT} a { padding: 1px 8px; border-radius: 8px; background: color-mix(in srgb, currentColor 18%, transparent); text-decoration: none !important; }`);
  add("code-glow", "Fancy code", "Text", "Code blocks get a glowing edge.", `${MSG} code[class*="hljs"], ${MSG} pre code { border: 1px solid #7c83ff !important; box-shadow: 0 0 14px #7c83ff55; border-radius: 10px !important; }`);
  add("code-big", "Big code", "Text", "Makes code easier to read.", `${MSG} code { font-size: 16px !important; line-height: 1.5 !important; }`);
  add("name-bold", "Bold names", "Text", "Extra bold usernames.", `${NAME} * { font-weight: 800 !important; }`);
  add("name-caps", "Capital names", "Text", "USERNAMES IN CAPITALS.", `${NAME} * { text-transform: uppercase; letter-spacing: .04em; }`);
  add("name-glow", "Glowing names", "Text", "Usernames glow in their own colour.", `${NAME} * { text-shadow: 0 0 10px currentColor; }`);
  add("name-colour", "One name colour", "Text", "Every username the same colour.", (o) => `${NAME} * { color: ${o("c")} !important; -webkit-text-fill-color: currentColor !important; }`, color("c", "Colour", "#5de0f0"));
  add("name-big", "Big names", "Text", "Makes usernames larger.", (o) => `${NAME} * { font-size: ${o("size")}px !important; }`, range("size", "Size", 16, 32, 20));

  // ---------------- Chat ----------------
  add("bubbles", "Chat bubbles", "Chat", "Messages sit in bubbles, like texting.", (o) => `${TEXT}:not(:empty) { width: fit-content; max-width: 80%; padding: 8px 14px !important; margin: 3px 0 !important; border-radius: 4px 18px 18px 18px; background: ${o("c")}; }`, color("c", "Bubble", "#33334a"));
  add("cards", "Message cards", "Chat", "Every message gets its own card.", `${MSG} > div { margin: 4px 14px !important; border-radius: 12px; background: color-mix(in srgb, var(--text-default, #fff) 5%, transparent) !important; }`);
  add("zebra", "Zebra stripes", "Chat", "Every other message is shaded.", `${MSG}:nth-of-type(even) { background: color-mix(in srgb, var(--text-default, #fff) 4%, transparent); }`);
  add("hover-glow", "Hover bar", "Chat", "A coloured bar on the message you point at.", (o) => `${MSG}:hover { box-shadow: inset 4px 0 0 ${o("c")}; }`, color("c", "Colour", "#8b7cff"));
  add("slide-in", "Slide in", "Chat", "New messages slide in.", `@keyframes zc-slide { from { opacity: 0; transform: translateX(-30px); } } ${MSG} { animation: zc-slide .3s ease-out !important; }`);
  add("pop-in", "Pop in", "Chat", "New messages pop up.", `@keyframes zc-pop { from { opacity: 0; scale: .85; } } ${MSG} > div { animation: zc-pop .25s cubic-bezier(.3,1.5,.5,1) !important; }`);
  add("drop-in", "Drop in", "Chat", "New messages fall from above.", `@keyframes zc-drop { from { opacity: 0; translate: 0 -24px; rotate: -1deg; } } ${MSG} { animation: zc-drop .35s cubic-bezier(.3,1.4,.5,1) !important; }`);
  add("fade-old", "Fade old messages", "Chat", "Older messages get dimmer.", `${MSG} { opacity: .45; transition: opacity .2s; } ${MSG}:nth-last-of-type(-n+8), ${MSG}:hover { opacity: 1; }`);
  add("centre-chat", "Centred chat", "Chat", "A narrow column in the middle, good on wide screens.", (o) => `[data-list-id="chat-messages"] { max-width: ${o("w")}px !important; margin-inline: auto !important; width: 100%; }`, range("w", "Width", 500, 1400, 850, 50));
  add("msg-gap", "Message gap", "Chat", "Space between messages.", (o) => `${MSG} { margin-block: ${o("gap")}px !important; }`, range("gap", "Gap", 0, 30, 8));
  add("times", "Always show times", "Chat", "Shows the time on every message.", `${MSG} [class*="timestamp"], ${MSG} time { opacity: 1 !important; visibility: visible !important; }`);
  add("mention-glow", "Ping glow", "Chat", "Messages that ping you light up.", (o) => `${MSG} [class*="mentioned"] { background: color-mix(in srgb, ${o("c")} 22%, transparent) !important; box-shadow: inset 4px 0 0 ${o("c")}, 0 0 18px color-mix(in srgb, ${o("c")} 45%, transparent); }`, color("c", "Colour", "#ffcf33"));
  add("reply-line", "Reply highlight", "Chat", "Replies get a coloured line.", (o) => `${MSG}:has([id^="message-reply-context-"]) { border-left: 3px solid ${o("c")}; }`, color("c", "Colour", "#5df08a"));
  add("spoilers", "Show spoilers", "Chat", "Spoilers are always visible.", `${MSG} [class*="spoiler"] { background: color-mix(in srgb, currentColor 14%, transparent) !important; filter: none !important; } ${MSG} [class*="spoiler"] * { opacity: 1 !important; filter: none !important; }`);
  add("react-big", "Big reactions", "Chat", "Reactions are bigger.", `[id^="message-reactions-"] { zoom: 1.4; }`);
  add("react-round", "Round reactions", "Chat", "Reactions become pills.", `[id^="message-reactions-"] [class*="reaction"] { border-radius: 99px !important; }`);
  add("box-round", "Round typing box", "Chat", "A pill-shaped typing box.", `${BOX}, ${BOX} > div { border-radius: 26px !important; }`);
  add("box-glow", "Glowing typing box", "Chat", "Lights up while you type.", (o) => `${BOX} { transition: box-shadow .25s; border-radius: 12px; } ${BOX}:focus-within { box-shadow: 0 0 0 2px ${o("c")}, 0 0 26px color-mix(in srgb, ${o("c")} 55%, transparent) !important; }`, color("c", "Glow", "#8b7cff"));
  add("box-big", "Big typing text", "Chat", "Larger text where you type.", `[data-slate-editor="true"] { font-size: 20px !important; }`);
  add("caret", "Coloured cursor", "Chat", "Changes the blinking typing line.", (o) => `[data-slate-editor="true"] { caret-color: ${o("c")} !important; }`, color("c", "Colour", "#ff5fa8"));

  // ---------------- Pictures ----------------
  add("avatar-square", "Square avatars", "Pictures", "Square profile pictures in chat.", `${AVATAR} { border-radius: 8px !important; }`);
  add("avatar-hex", "Hexagon avatars", "Pictures", "Six-sided profile pictures in chat.", `${AVATAR} { border-radius: 0 !important; clip-path: polygon(50% 0, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%); }`);
  add("avatar-squircle", "Blob avatars", "Pictures", "Wobbly blob profile pictures.", `${AVATAR} { border-radius: 62% 38% 46% 54% / 46% 56% 44% 54% !important; }`);
  add("avatar-spin", "Spinning avatars", "Pictures", "Avatars spin when you point at them.", `${AVATAR} { transition: rotate .6s !important; } ${MSG}:hover img[class*="avatar"] { rotate: 360deg; }`);
  add("avatar-bounce", "Bouncy avatars", "Pictures", "Avatars jump when you point at them.", `${AVATAR} { transition: scale .25s cubic-bezier(.3,2,.5,1) !important; } ${MSG}:hover img[class*="avatar"] { scale: 1.18; }`);
  add("avatar-ring", "Avatar rings", "Pictures", "A coloured ring around avatars.", (o) => `${AVATAR} { box-shadow: 0 0 0 2px ${o("c")}, 0 0 12px ${o("c")}; }`, color("c", "Colour", "#5df08a"));
  add("avatar-grey", "Grey avatars", "Pictures", "Avatars are grey until you point at them.", `${AVATAR} { filter: grayscale(1); transition: filter .2s; } ${MSG}:hover img[class*="avatar"] { filter: none; }`);
  add("pic-round", "Rounder pictures", "Pictures", "Big rounded corners on pictures.", `${MEDIA} img, ${MEDIA} video, ${MEDIA} [class*="imageWrapper"] { border-radius: 20px !important; }`);
  add("pic-small", "Small pictures", "Pictures", "Stops pictures filling the chat.", (o) => `${MEDIA} [class*="imageWrapper"], ${MEDIA} video { max-width: ${o("w")}px !important; max-height: ${o("w")}px !important; }`, range("w", "Biggest size", 80, 400, 200, 20));
  add("pic-zoom", "Zoom pictures", "Pictures", "Pictures grow when you point at them.", `${MEDIA} img { transition: scale .25s !important; } ${MEDIA} img:hover { scale: 1.08; }`);
  add("pic-grey", "Black and white pictures", "Pictures", "Colour comes back when you point.", `${MEDIA} img, ${MEDIA} video { filter: grayscale(1); transition: filter .25s; } ${MEDIA} img:hover, ${MEDIA} video:hover { filter: none; }`);
  add("pic-blur", "Blur pictures", "Pictures", "Blurs pictures until you point at them.", `${MEDIA} img, ${MEDIA} video { filter: blur(26px); transition: filter .2s; } ${MEDIA} img:hover, ${MEDIA} video:hover { filter: none; }`);
  add("pic-polaroid", "Polaroids", "Pictures", "Pictures get a white photo frame.", `${MEDIA} [class*="imageWrapper"] { border: 8px solid #fff; border-bottom-width: 28px; box-shadow: 0 6px 18px #0007; rotate: -1.5deg; border-radius: 2px !important; }`);
  add("emoji-big", "Giant emojis", "Pictures", "Emojis in messages are huge.", (o) => `${EMOJI} { width: ${o("s")}px !important; height: ${o("s")}px !important; object-fit: contain; }`, range("s", "Size", 24, 140, 64));
  add("emoji-spin", "Spinny emojis", "Pictures", "Emojis spin when you point at them.", `${EMOJI} { transition: rotate .5s !important; } ${EMOJI}:hover { rotate: 360deg; }`);
  add("emoji-dance", "Dancing emojis", "Pictures", "Emojis never stop wiggling.", `@keyframes zc-dance { from { rotate: -14deg; } to { rotate: 14deg; scale: 1.1; } } ${EMOJI} { animation: zc-dance .4s infinite alternate ease-in-out !important; }`);

  // ---------------- Sidebars ----------------
  add("server-square", "Square servers", "Sidebars", "Square server icons.", `${SERVERS} foreignObject { mask: none !important; } ${SERVERS} foreignObject img { border-radius: 4px !important; }`);
  add("server-round", "Round servers", "Sidebars", "Circle server icons.", `${SERVERS} foreignObject { mask: none !important; } ${SERVERS} foreignObject > * , ${SERVERS} foreignObject img { border-radius: 50% !important; }`);
  add("server-bounce", "Bouncy servers", "Sidebars", "Server icons jump when you point at them.", `${SERVERS} [class*="blobContainer"] { transition: scale .25s cubic-bezier(.3,2,.5,1); } ${SERVERS} [class*="blobContainer"]:hover { scale: 1.14; }`);
  add("server-grey", "Grey servers", "Sidebars", "Server icons are grey until you point.", `${SERVERS} img { filter: grayscale(1); transition: filter .2s; } ${SERVERS} img:hover { filter: none; }`);
  add("servers-hide", "Tuck away servers", "Sidebars", "The server list hides until your mouse hits the left edge.", `${SERVERBAR} { margin-left: -64px !important; opacity: .3; transition: margin .25s, opacity .25s; z-index: 5; } ${SERVERBAR}:hover { margin-left: 0 !important; opacity: 1; }`);
  add("members-hide", "Tuck away members", "Sidebars", "The member list shrinks until you point at it.", `${MEMBERS} { width: 60px !important; min-width: 60px !important; transition: width .25s, min-width .25s; overflow: hidden; } ${MEMBERS}:hover { width: 264px !important; min-width: 264px !important; }`);
  add("channel-slim", "Slim channels", "Sidebars", "Fit more channels on screen.", `${CHANNEL} { padding-block: 1px !important; min-height: 24px !important; font-size: 14px !important; }`);
  add("channel-slide", "Sliding channels", "Sidebars", "Channels slide over when you point at them.", `${CHANNEL} { transition: translate .18s !important; } ${CHANNEL}:hover { translate: 6px 0; }`);
  add("channel-glow", "Glowing channels", "Sidebars", "The channel you point at glows.", (o) => `${CHANNEL}:hover { text-shadow: 0 0 10px ${o("c")}; filter: drop-shadow(0 0 6px ${o("c")}); }`, color("c", "Colour", "#5de0f0"));
  add("channel-unread", "Bright unread", "Sidebars", "Unread channels stand out.", (o) => `${CHANNELS} [class*="modeUnread"] * { color: ${o("c")} !important; font-weight: 700 !important; }`, color("c", "Colour", "#ffd84d"));
  add("channel-read", "Dim read channels", "Sidebars", "Fades channels with nothing new.", `${CHANNELS} li [class*="wrapper"]:not([class*="modeUnread"]):not([class*="modeSelected"]) ${CHANNEL} { opacity: .55; } ${CHANNELS} li:hover ${CHANNEL} { opacity: 1 !important; }`);
  add("offline-dim", "Ghost offline people", "Sidebars", "Offline members are nearly invisible.", `${MEMBERS} [class*="offline"] { opacity: .12 !important; }`);
  add("member-slide", "Sliding members", "Sidebars", "Members slide when you point at them.", `${MEMBERS} ${MEMBER} { transition: translate .18s; } ${MEMBERS} ${MEMBER}:hover { translate: -6px 0; }`);
  add("sidebar-wide", "Channel list width", "Sidebars", "Make the channel list wider or thinner.", (o) => `${CHANNELS} { width: ${o("w")}px !important; }`, range("w", "Width", 180, 420, 300, 10));

  // ---------------- Hide stuff ----------------
  add("no-gif", "No GIF button", "Hide stuff", "Hides the GIF button.", hide('[aria-label="Open GIF picker"]'));
  add("no-sticker-btn", "No sticker button", "Hide stuff", "Hides the sticker button.", hide('[aria-label="Open sticker picker"]'));
  add("no-emoji-btn", "No emoji button", "Hide stuff", "Hides the emoji button where you type.", hide(`${BOX} [aria-label="Select emoji"]`, `${BOX} [class*="emojiButton"]`));
  add("no-apps", "No apps button", "Hide stuff", "Hides the Apps button where you type.", hide(`${BOX} [aria-label="Apps"]`, `${BOX} [class*="app-launcher"], ${BOX} [class*="appLauncher"]`));
  add("no-typing", "No typing dots", "Hide stuff", "Hides “someone is typing”.", hide('[class*="typingDots"]', '[class*="typing_"]'));
  add("no-avatars", "No avatars", "Hide stuff", "Hides profile pictures in chat.", hide(AVATAR));
  add("no-pics", "No pictures", "Hide stuff", "Hides every picture and video.", hide(`${MEDIA} [class*="imageWrapper"]`, `${MEDIA} video`));
  add("no-embeds", "No embeds", "Hide stuff", "Hides link previews.", hide(`${MEDIA} article`, `${MEDIA} [class*="embedFull"]`));
  add("no-stickers", "No stickers", "Hide stuff", "Hides stickers in chat.", hide(`${MSG} [data-type="sticker"]`, `${MSG} [class*="stickerAsset"]`));
  add("no-reacts", "No reactions", "Hide stuff", "Hides reactions.", hide('[id^="message-reactions-"]'));
  add("no-times", "No times", "Hide stuff", "Hides the time on messages.", hide(`${MSG} time`));
  add("no-joins", "No join messages", "Hide stuff", "Hides join, boost and pin notices.", hide(`${MSG}:has([class*="systemMessage"])`));
  add("no-edited", "No (edited)", "Hide stuff", "Hides the edited label.", hide(`${MSG} [class*="edited"]`));
  add("no-bot-tag", "No app tags", "Hide stuff", "Hides the APP badge on bots.", hide('[class*="botTag"]'));
  add("no-server-tag", "No server tags", "Hide stuff", "Hides the little tags next to names.", hide('[class*="clanTag"]', '[class*="guildTag"]', `${NAME} [class*="chiplet"]`));
  add("no-dates", "No date lines", "Hide stuff", "Hides the date between days.", hide('[data-list-id="chat-messages"] [role="separator"]'));
  add("no-newbar", "No unread bar", "Hide stuff", "Hides the “new messages” bar.", hide('[class*="newMessagesBar"]'));
  add("no-jump", "No jump bar", "Hide stuff", "Hides “jump to present”.", hide('[class*="jumpToPresentBar"]'));
  add("no-toolbar", "No message buttons", "Hide stuff", "Hides the buttons that pop up on messages.", hide(`${MSG} [class*="buttonContainer"]`));
  add("no-replies", "No reply previews", "Hide stuff", "Hides the small message above replies.", hide('[id^="message-reply-context-"]', `${MSG} [class*="repliedMessage"]`));
  add("no-badges", "No red badges", "Hide stuff", "Hides red notification numbers.", hide('[class*="numberBadge"]'));
  add("no-pills", "No unread dots", "Hide stuff", "Hides the white dots by servers.", hide(`${SERVERBAR} [class*="pill"]`));
  add("no-add", "No add server", "Hide stuff", "Hides the + button.", hide('[data-list-item-id="guildsnav___create-join-button"]'));
  add("no-discover", "No discover", "Hide stuff", "Hides the compass button.", hide('[data-list-item-id="guildsnav___guild-discover-button"]'));
  add("no-active", "No Active Now", "Hide stuff", "Hides Active Now on the friends page.", hide('[class*="nowPlayingColumn"]'));
  add("no-activity", "No statuses", "Hide stuff", "Hides what members are playing.", hide(`${MEMBERS} [class*="subText"]`, `${MEMBERS} [class*="activity"]`));
  add("no-banner", "No server banner", "Hide stuff", "Hides the picture above channels.", hide(`${CHANNELS} [class*="animatedContainer"]`, `${CHANNELS} [class*="bannerImage"]`));
  add("no-help", "No help button", "Hide stuff", "Hides the ? at the top.", hide('[aria-label="Help"]'));
  add("no-inbox", "No inbox", "Hide stuff", "Hides the inbox at the top.", hide('[aria-label="Inbox"]'));
  add("no-members", "No member list", "Hide stuff", "Hides the member list.", hide(MEMBERS));
  add("no-offline", "No offline members", "Hide stuff", "Hides people who are offline.", `${MEMBERS} [class*="offline"] { visibility: hidden !important; }`);

  // ---------------- Screen ----------------
  const OVER = (css) => `html::after { content: ""; position: fixed; inset: 0; pointer-events: none; z-index: 9996; ${css} }`;
  add("night", "Night light", "Screen", "A warm tint that's easier on your eyes.", (o) => OVER(`background: #ff8a1f; mix-blend-mode: multiply; opacity: ${o("n") / 100};`), range("n", "Strength", 5, 90, 35));
  add("dimmer", "Dimmer", "Screen", "Darker than your monitor can go.", (o) => `#app-mount { filter: brightness(${o("n") / 100}); }`, range("n", "Brightness", 20, 100, 70));
  add("mono", "Black and white", "Screen", "No colours anywhere.", "#app-mount { filter: grayscale(1); }");
  add("vivid", "Extra vivid", "Screen", "Every colour is stronger.", "#app-mount { filter: saturate(1.8); }");
  add("invert", "Inverted", "Screen", "Flips every colour.", "#app-mount { filter: invert(1) hue-rotate(180deg); }");
  add("contrast", "High contrast", "Screen", "Sharper lights and darks.", "#app-mount { filter: contrast(1.3); }");
  add("vhs", "Old TV", "Screen", "Scan lines like an old TV.", OVER("background: repeating-linear-gradient(#0000 0 2px, #0004 2px 4px); box-shadow: inset 0 0 140px #000a;"));
  add("vignette", "Cinema edges", "Screen", "Dark edges, like a film.", OVER("box-shadow: inset 0 0 220px #000c;"));
  add("thin-scroll", "Thin scrollbars", "Screen", "Slim scrollbars.", "* { scrollbar-width: thin !important; }");
  add("no-scroll", "No scrollbars", "Screen", "Hides scrollbars. You can still scroll.", "* { scrollbar-width: none !important; } *::-webkit-scrollbar { display: none !important; }");
  add("selection", "Highlight colour", "Screen", "Colour of text you select.", (o) => `*::selection { background: ${o("c")} !important; color: #111 !important; }`, color("c", "Colour", "#5df08a"));
  add("cross", "Crosshair cursor", "Screen", "Your mouse becomes a crosshair.", "* { cursor: crosshair !important; }");
  add("no-motion", "No animations", "Screen", "Stops Discord's animations, so it feels snappier.", "#app-mount *, #app-mount *::before, #app-mount *::after { animation-duration: .01s !important; transition-duration: .01s !important; }");
  add("glass", "Glass menus", "Screen", "Pop-up menus look like frosted glass.", '[role="menu"], [class*="layer_"] [role="tooltip"] { background: color-mix(in srgb, var(--background-surface-high, #222) 65%, transparent) !important; backdrop-filter: blur(16px) saturate(1.5); }');
  add("frame", "Glowing window", "Screen", "A coloured glow around the window.", (o) => OVER(`box-shadow: inset 0 0 0 2px ${o("c")}, inset 0 0 40px color-mix(in srgb, ${o("c")} 50%, transparent);`), color("c", "Colour", "#8b7cff"));

  // ---------------- Fun ----------------
  add("flip-msg", "Upside down", "Fun", "Messages are upside down until you point at them.", `${TEXT} { rotate: 180deg; transition: rotate .4s; } ${MSG}:hover ${TEXT} { rotate: 0deg; }`);
  add("mirror", "Mirror", "Fun", "Flips the whole chat backwards.", `[data-list-id="chat-messages"] { scale: -1 1; }`);
  add("wonky", "Wonky chat", "Fun", "Nothing is quite straight.", `${MSG}:nth-of-type(odd) { rotate: .8deg; } ${MSG}:nth-of-type(even) { rotate: -.8deg; }`);
  add("jelly", "Jelly messages", "Fun", "Messages wobble when you point at them.", `@keyframes zc-jelly { 30% { scale: 1.02 .96; } 60% { scale: .98 1.04; } } ${MSG}:hover > div { animation: zc-jelly .4s !important; }`);
  add("secret", "Secret chat", "Fun", "All messages are blurred until you point at them.", `${TEXT} { filter: blur(6px); transition: filter .15s; } ${MSG}:hover ${TEXT} { filter: none; }`);
}

// my-plugin.js - YOUR plugin! Change this one.
//
// After you edit it: save, then press "Reload Discord" in the Ziftycord menu.
// You can also add more .js files to this folder; they load automatically.

Ziftycord.plugin({
  id: "my-plugin",
  name: "My plugin",
  description: "Puts a coloured line next to messages that contain a question mark.",

  start(api) {
    api.onMessage((message) => {
      // message.textContent is what the message says
      if (message.textContent.includes("?")) {
        message.style.borderLeft = "3px solid gold";
        message.style.paddingLeft = "8px";

        // Puts it back to normal when you switch the plugin off
        api.onStop(() => {
          message.style.borderLeft = "";
          message.style.paddingLeft = "";
        });
      }
    });
  },
});

// CHALLENGES (easiest first)
//
// 1. Change the line colour from gold to something else.
//
// 2. Only mark messages that say "gg".
//    Hint: what if someone types "GG"? Look up toLowerCase().
//
// 3. Make long messages (over 200 letters) smaller.
//    Hint: textContent.length, and message.style.fontSize
//
// 4. Make a second plugin in this file that counts the messages it has seen
//    and shows the number in a corner.
//    Hint: copy how the Clock plugin in built-in.js uses api.addElement.

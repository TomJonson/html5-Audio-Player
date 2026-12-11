/*!
 * Player Plugin for jPlayer JavaScript Library.
 * Web Player Only HTML5 Version.
 * The autoplay function does not work in mobile and new web browsers.
 * You need to add a play button and then click it.
 * Copyright 2017-2026 Player.
 * Author: Tom Jonson.
 * Licensed under the Apache License 2.0.
 * https://github.com/TomJonson/html5-Audio-Player/blob/master/LICENSE
 * Version: 5.27.690
 * Date: 04.12.2026
 * WebSite (https://github.com/TomJonson/html5-Audio-Player)
 */
var jPlayerAndroidFix = (function ($) {
    class Fix {
        constructor(id, media, options) {
            // Store the params.
            this.id = id;
            this.media = media;
            this.options = options;
            this.playFix = false;

            // Make a jQuery selector of the id, for use by the jPlayer instance.
            this.player = $(this.id);

            // Make the ready event to set the media to initiate.
            this.player.on($.jPlayer.event.ready, () => {
                // Use this fix's setMedia() method.
                this.setMedia(this.media);
            });

            // Apply Android fixes.
            if ($.jPlayer.platform.android) {
                // Fix playing new media immediately after setMedia.
                this.player.on($.jPlayer.event.progress, () => {
                    if (this.playFixRequired) {
                        this.playFixRequired = false;

                        // Play if required, otherwise it will wait for the normal GUI input.
                        if (this.playFix) {
                            this.playFix = false;
                            this.player.jPlayer("play");
                        }
                    }
                });

                // Fix missing ended events.
                this.player.on($.jPlayer.event.ended, (event) => {
                    if (this.endedFix) {
                        this.endedFix = false;
                        var remaining = event.jPlayer.status.duration - event.jPlayer.status.currentTime;

                        if (
                            event.jPlayer.status.currentTime === 0 || remaining < 1
                        ) {
                            // Trigger the ended event from inside jplayer instance.
                            setTimeout(() => {
                                this.setMedia(this.media);

                                // Restore loop state after the setMedia reset.
                                if (this.player.jPlayer("option", "loop")) {
                                    this.player.jPlayer("play");
                                }
                            }, 0);
                        }
                    }
                });
            }

            // Instance jPlayer.
            this.player.jPlayer(this.options);

            // Store a local copy of the jPlayer instance's object.
            this.jPlayer = this.player.data("jPlayer");

            // Store the real cssSelectorAncestor being used.
            this.cssSelectorAncestor = this.player.jPlayer("option", "cssSelectorAncestor");

            // Apply Android fixes.
            this.resetAndroid();
        }

        setMedia(media) {
            this.media = media;

            // Apply Android fixes.
            this.resetAndroid();

            // Set the media.
            this.player.jPlayer("setMedia", this.media);
            return this;
        }

        play() {
            // Apply Android fixes.
            if ($.jPlayer.platform.android && this.playFixRequired) {
                // Apply Android play fix, if it is required.
                this.player.jPlayer("play");
                this.playFix = true;
            } else {
                // Other browsers play it, as does Android if the fix is no longer required.
                this.player.jPlayer("play");
            }
        }

        resetAndroid() {
            // Apply Android fixes.
            if ($.jPlayer.platform.android) {
                this.player.jPlayer("clearMedia");
                this.playFix = false;

                // These flags must be enabled after resetting media so the
                // Android workaround can handle playback and ended events.
                this.playFixRequired = true;
                this.endedFix = true;
            }
        }
    }

    return Fix;
})($);

$(document).ready(function () {
    const VOLUME_WIDTH = 70; // Default volume bar width
    const VOLUME_PADDING = 3; // Padding for volume bar
    const STREAM_PROTOCOL = "https://";
    const STREAM_HOST = "lradiostation.com";
    const STREAM_PATH = "/live.aac";
    const SUBDOMAINS = ["radio.", "radio2.", "streaming."];
    const PLAY_POSITION = "-59px 0px";
    const PAUSE_POSITION = "0px 0px";
    const DEFAULT_VOLUME = 100;

    // Build a stream URL for the requested fallback host.
    const buildStreamUrl = (attempt = 0) => {
        const subdomain = SUBDOMAINS[attempt];
        return `${STREAM_PROTOCOL}${subdomain}${STREAM_HOST}${STREAM_PATH}`;
    };

    let streamAttempt = 0;
    const media = { m4a: buildStreamUrl(streamAttempt) };

    const options = {
        solution: "html",
        supplied: "m4a",
        preload: "none",
        useStateClassSkin: false,
        autoBlur: false,
        keyEnabled: true,
        currentTime: ".jtimer"
    };

    const playerElement = $("#containerHidden");
    const myAndroidFix = new jPlayerAndroidFix(playerElement, media, options);

    let isPlaying = false;

    const updateTimer = (event) => {
        const { currentTime } = event.jPlayer.status;
        $(".jtimer").text($.jPlayer.convertTime(currentTime > 0 ? currentTime : 0));
    };

    // Bind timeupdate once instead of re-binding on every play event.
    playerElement.on($.jPlayer.event.timeupdate, updateTimer);

    playerElement.on($.jPlayer.event.play, () => {
        isPlaying = true;
        $("#aPlayPause").css("background-position", PLAY_POSITION);
    });

    playerElement.on($.jPlayer.event.pause, (event) => {
        isPlaying = false;
        $("#aPlayPause").css("background-position", PAUSE_POSITION);

        if (event.jPlayer.status.currentTime === 0 || event.jPlayer.status.ended) {
            $(".jtimer").text("00:00");
        }
    });

    // Retry the stream using the next configured host when playback fails.
    playerElement.on($.jPlayer.event.error, () => {
    isPlaying = false;
    $("#aPlayPause").css("background-position", PAUSE_POSITION);

    if (streamAttempt >= SUBDOMAINS.length - 1) {
        return;
    }

    streamAttempt += 1;
    media.m4a = buildStreamUrl(streamAttempt);

    // Retry with the next host, but do not loop forever.
    myAndroidFix.setMedia(media);
    myAndroidFix.play();
});

// PlayStop Button.
const playStop = () => {
    if (isPlaying) {
        myAndroidFix.player.jPlayer("stop");
        return;
    }

    streamAttempt = 0;
    media.m4a = buildStreamUrl(streamAttempt);
    myAndroidFix.setMedia(media);
    myAndroidFix.play();
};

$("#aPlayPause").click(playStop);

    // Volume control — encapsulated in a closure.
    (() => {
        let value = DEFAULT_VOLUME;

        const $volume = $("#volume");
        const $fill = $("<div class=\"fill\"></div>");
        const $handler = $("<span class=\"handler\"></span>");

        const clamp = (val) =>
            Math.max(0, Math.min(100, parseInt(val, 10)));

        const onChange = (val) => {
            playerElement.jPlayer("volume", val / 100);
        };

        const draw = () => {
            const width = VOLUME_WIDTH - 2 * VOLUME_PADDING;
            const position = (value / 100) * width + VOLUME_PADDING;

            $handler.css("left", `${position}px`);
            $fill.css("width", `${position}px`);
        };

        const setValue = (val) => {
            if (isNaN(val)) {
                return false;
            }

            const next = clamp(val);
            if (value === next) {
                return false;
            }

            value = next;
            draw();
            onChange(value);
            return true;
        };

        const calculateFromMouse = (x) => {
            const adjusted = x - VOLUME_PADDING;
            const width = VOLUME_WIDTH - 2 * VOLUME_PADDING;
            const percentage = (adjusted / width) * 100;

            setValue(parseInt(percentage, 10));
        };

        $volume.append($fill).append($handler);

        // Keep the jPlayer volume synchronized with the visual control.
        onChange(value);
        draw();

        $volume.on("mousedown.vol", (event) => {
            const { left } = $volume.offset();
            calculateFromMouse(event.pageX - left);

            $(document).on("mousemove.vol", (moveEvent) => {
                    const { left: currentLeft } = $volume.offset();
                    calculateFromMouse(moveEvent.pageX - currentLeft);
                }).on("mouseup.vol", () => {
                    $(document).off("mousemove.vol mouseup.vol");
                });

            return false;
        });

        $volume.on("mouseup.vol", (event) => {
            const { right } = $volume.offset();
            calculateFromMouse(event.pageX - right);

            $(document).on("mouseup.vol", (moveEvent) => {
                    const { right: currentRight } = $volume.offset();
                    calculateFromMouse(moveEvent.pageX - currentRight);
                }).on("mouseup.vol", () => {
                    $(document).off("mousemove.vol mouseup.vol");
                });

            return false;
        });
    })();

    // Translate touch events to mouse events so the volume drag works on mobile.
    const touchEventMap = {
        touchstart: "mousedown",
        touchmove: "mousemove",
        touchend: "mouseup",
        touchcancel: "mouseup"
    };

    const touchTargetSelector = "#volume, #aPlayPause";

const touchHandler = (event) => {
    if (!event.changedTouches || event.changedTouches.length === 0) {
        return;
    }

    const targetNode = event.target;
    if (!(targetNode instanceof Element)) {
        return;
    }

    const target = targetNode.closest(touchTargetSelector);
    if (!target) {
        return;
    }

    const touch = event.changedTouches[0];
    const type = touchEventMap[event.type];
    if (!type) {
        return;
    }

    const simulatedEvent = new MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        view: window,
        detail: 1,
        screenX: touch.screenX,
        //screenY: touch.screenY,
        clientX: touch.clientX,
        //clientY: touch.clientY,
        button: 0
    });

    const handled = target.dispatchEvent(simulatedEvent);
    if (!handled && type === "mousedown") {
        event.preventDefault();
    }
    if (!handled && type === "mouseup") {
        event.preventDefault();
    }
};

if ("ontouchstart" in window) {
    const touchOptions = { passive: false, capture: true };
    ["touchstart", "touchmove", "touchend", "touchcancel"].forEach((type) => {
        document.addEventListener(type, touchHandler, touchOptions);
    });
}
});

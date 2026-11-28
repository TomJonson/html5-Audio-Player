/*!
 * Player Plugin for jPlayer JavaScript Library.
 * Web Player Only HTML5 Version.
 * The autoplay function does not work in mobile and new web browsers.
 * You need to add a play button and then click it.
 * Copyright 2017-2026 Player.
 * Author: Tom Jonson.
 * Licensed under the Apache License 2.0.
 * https://github.com/TomJonson/html5-Audio-Player/blob/master/LICENSE
 * Version: 5.27.675
 * Date: 28.11.2026
 * WebSite (https://github.com/TomJonson/html5-Audio-Player)
 */

var jPlayerAndroidFix = (function ($) {
    class Fix {
        constructor(id, media, options) {
            this.id = id;
            this.media = media;
            this.options = options;
            this.playFix = false;
            this.player = $(this.id);

            this.player.on($.jPlayer.event.ready, () => {
                this.setMedia(this.media);
            });

            if ($.jPlayer.platform.android) {
                this.player.on($.jPlayer.event.progress, () => {
                    if (this.playFixRequired) {
                        this.playFixRequired = false;

                        if (this.playFix) {
                            this.playFix = false;
                            this.player.jPlayer("play");
                        }
                    }
                });

                this.player.on($.jPlayer.event.ended, (event) => {
                    if (!this.endedFix) {
                        return;
                    }

                    this.endedFix = false;
                    const remaining = event.jPlayer.status.duration - event.jPlayer.status.currentTime;

                    if (
                        event.jPlayer.status.currentTime === 0 || remaining < 1
                    ) {
                        setTimeout(() => {
                            this.setMedia(this.media);

                            if (this.player.jPlayer("option", "loop")) {
                                this.player.jPlayer("play");
                            }
                        }, 0);
                    }
                });
            }

            this.player.jPlayer(this.options);
            this.jPlayer = this.player.data("jPlayer");
            this.cssSelectorAncestor = this.player.jPlayer("option", "cssSelectorAncestor");
            this.resetAndroid();
        }

        setMedia(media) {
            this.media = media;
            this.resetAndroid();
            this.player.jPlayer("setMedia", this.media);
            return this;
        }

        play() {
            this.player.jPlayer("play");

            if ($.jPlayer.platform.android && this.playFixRequired) {
                this.playFix = true;
            }
        }

        resetAndroid() {
            if ($.jPlayer.platform.android) {
                this.player.jPlayer("clearMedia");
                this.playFix = false;
                this.playFixRequired = true;
                this.endedFix = true;
            }
        }
    }

    return Fix;
})($);

$(document).ready(function () {
    const VOLUME_WIDTH = 70;
    const VOLUME_PADDING = 3;
    const STREAM_PROTOCOL = "https://";
    const STREAM_HOST = "domain";
    const STREAM_PATH = "/live.aac";
    const SUBDOMAINS = ["radio.", "radio2.", "streaming."];
    const PLAY_POSITION = "-59px 0px";
    const PAUSE_POSITION = "0px 0px";
    const DEFAULT_VOLUME = 100;

    const buildStreamUrl = (attempt = 0) => {
        const subdomain = SUBDOMAINS[attempt];
        return `${STREAM_PROTOCOL}${subdomain}${STREAM_HOST}${STREAM_PATH}`;
    };

    let streamAttempt = 0;
    let retryInProgress = false;
    let isPlaying = false;
    let retryTimer = null;

    const media = {
        m4a: buildStreamUrl(streamAttempt)
    };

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

    const updateTimer = (event) => {
        const currentTime = event.jPlayer.status.currentTime;

        $(".jtimer").text(
            $.jPlayer.convertTime(currentTime > 0 ? currentTime : 0)
        );
    };

    playerElement.on($.jPlayer.event.timeupdate, updateTimer);

    playerElement.on($.jPlayer.event.play, () => {
        isPlaying = true;
        retryInProgress = false;
        $("#aPlayPause").css("background-position", PLAY_POSITION);
    });

    playerElement.on($.jPlayer.event.pause, (event) => {
        isPlaying = false;
        $("#aPlayPause").css("background-position", PAUSE_POSITION);

        if (event.jPlayer.status.currentTime === 0 || event.jPlayer.status.ended) {
            $(".jtimer").text("00:00");
        }
    });

    playerElement.on($.jPlayer.event.error, () => {
        isPlaying = false;
        $("#aPlayPause").css("background-position", PAUSE_POSITION);

        if (retryInProgress) {
            return;
        }

        if (streamAttempt >= SUBDOMAINS.length - 1) {
            retryInProgress = false;
            return;
        }

        retryInProgress = true;
        streamAttempt += 1;
        media.m4a = buildStreamUrl(streamAttempt);

        clearTimeout(retryTimer);

        retryTimer = setTimeout(() => {
            retryTimer = null;

            // Reset the latch before trying the next stream so a later
            // error can advance streamAttempt and try the remaining URLs.
            retryInProgress = false;
            myAndroidFix.setMedia(media);
            myAndroidFix.play();
        }, 250);
    });

    const playStop = () => {
        if (isPlaying) {
            myAndroidFix.player.jPlayer("stop");
            return;
        }

        clearTimeout(retryTimer);
        retryTimer = null;
        retryInProgress = false;
        streamAttempt = 0;
        media.m4a = buildStreamUrl(streamAttempt);
        myAndroidFix.setMedia(media);
        myAndroidFix.play();
    };

    $("#aPlayPause").on("click", playStop);

    (() => {
        let value = DEFAULT_VOLUME;
        const $volume = $("#volume");
        const $fill = $('<div class="fill"></div>');
        const $handler = $('<span class="handler"></span>');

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
            if (Number.isNaNaN(val)) {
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

        const calculateFromPointer = (clientX) => {
            const { left } = $volume.offset();
            const adjusted = clientX - left - VOLUME_PADDING;
            const width = VOLUME_WIDTH - 2 * VOLUME_PADDING;

            setValue(parseInt((adjusted / width) * 100, 10));
        };

        $volume.append($fill).append($handler).css("touch-action", "none");

        onChange(value);
        draw();

        $volume.on("pointerdown.vol", (event) => {
            if (event.pointerType === "mouse" && event.button !== 0) {
                return;
            }

            event.preventDefault();
            calculateFromPointer(event.clientX);

            const element = $volume[0];

            if (element.setPointerCapture) {
                element.setPointerCapture(event.pointerId);
            }

            $volume.on("pointermove.vol", (moveEvent) => {
                moveEvent.preventDefault();
                calculateFromPointer(moveEvent.clientX);
            });

            $volume.one("pointerup.vol pointercancel.vol", () => {
                $volume.off("pointermove.vol");
            });
        });
    })();
});

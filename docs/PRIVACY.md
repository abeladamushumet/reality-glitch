# Privacy

This page describes what the application does. It is not legal advice.

## Camera

- The camera starts only when you press **Turn on camera**. Opening a page never requests it.
- Going back to the landing page, pressing **Turn off camera** or closing the tab stops it.
- The microphone is never requested.

## Processing

Every frame is processed in your browser, on your device. The application has no server component that could receive pictures.

It finds the positions of your hands and the outline of a person. It does not detect or recognise faces, does not try to tell who you are, and discards landmarks and masks within moments. Up to two seconds of small frames stay in graphics memory for the reverse effect and are overwritten continuously.

## Recordings

A recording exists in the tab's memory until you download or discard it. Closing the tab deletes it. Where a downloaded file goes from there is up to you.

## What is stored

Your settings are saved in the browser's local storage under `reality-glitch-settings`: mode, sliders, resolution, quality and comfort options. If you use **Measure my hand**, two numbers are saved with them, the pinch limits as a proportion of your hand's size. The chosen camera's ID is not saved. Clearing the site's data removes everything.

There are no cookies, no accounts and no analytics.

## Network requests

The page loads its own files (code, fonts, models, demo clip) from the server that hosts it, and nothing from anywhere else. Two safeguards enforce this in the production build:

- A content security policy that allows connections to the page's own origin only.
- A pinned version of MediaPipe. Newer versions send usage metrics to Google, version 0.10.35 does not.

A browser test checks that no request goes to another server.

## Limits of this promise

- Whoever hosts the page can see ordinary web server logs, such as your IP address.
- The policy is part of the production build. The development server (`npm run dev`) does not set it.
- Browser extensions with access to the page can see what it shows.

# One Year With You

This is a private anniversary website for May 27, 2026 at 7:25 PM Pakistan time.

## How to personalize it

Edit `content.js`. The important sections are:

- `names`: change `you` and `me`
- `privacy.passcodes`: change the private unlock codes
- `privacy.question`: change the opening question
- `timeline`: add how you met, when feelings started, the confession, the latest meeting, and your hardest moments
- `insecurityNote`: change the "Open Whenever You Feel Insecure About Yourself" section
- `letter.paragraphs`: replace the sample letter with your own words
- `gallery`: add image file paths after you place photos in this folder
- `reasonsSeed`, `openWhen`, `promises`, and `future`: make the messages more personal

## Adding photos

Put photos inside the `photos` folder.

Profile photos:

- `photos/muarij.jpg` (or `.png`, `.webp`, `.jpeg`)
- `photos/kaynaaat.jpg` (or `.png`, `.webp`, `.jpeg`)

Memory photos:

- `photos/1.jpg` for the first text / first gallery card
- `photos/2.jpg` for the long calls / second gallery card
- `photos/3.jpg`, `photos/4.jpg`, etc. for the memory cards

The site is configured with extension-free paths like:

```js
image: "photos/1"
```

So you can use `.jpg`, `.png`, `.webp`, or `.jpeg` without editing the code. If a photo is missing, the frame stays as a placeholder instead of breaking the page.

## Adding music

Put one song in the `music` folder using one of these names:

- `music/song.mp3`
- `music/song.m4a`
- `music/song.ogg`
- `music/song.wav`

The music button will try those files first. If there is no song file yet, it falls back to the built-in soft tones.

## Private unlock

The site asks:

```text
Name the person who is the most important in Muarij's life
```

Accepted answers are:

- `kaynat`
- `kaynaat`
- `kaynaaat`

To remove the lock, set:

```js
privacy: {
  enabled: false,
  passcodes: []
}
```

## Little reply saving

The "Leave a Little Reply" box saves to the browser's `localStorage` on the device where she opens the website. It does not automatically send the message anywhere.

The "Prepare email" button opens the device's email app with the message filled in, but she still has to choose the recipient and send it herself.

## Running locally

Open `index.html` directly, or run a local server:

```powershell
python -m http.server 4173
```

Then visit:

```text
http://localhost:4173
```

# Tinaoke

Tinaoke is a Karaoke app for private gatherings. The host runs a room from a phone or laptop, singers reserve songs from their own phones, and one shared screen plays the YouTube videos. Guests can join without creating an account.

[Host a session](https://tinaoke.vercel.app/login) · [Join a room](https://tinaoke.vercel.app/join) · [Developer setup](#developer-setup)

<img src="docs/screenshots/welcome.png" alt="Welcome screen with Host a session and Join a room options" width="650">

**For your first song**, create a room, open the TV link on the shared screen, approve the display, and have someone reserve a song. Select **Start** on the host device to begin the countdown.

## Install Tinaoke

Open [Tinaoke](https://tinaoke.vercel.app/) in a browser on the device you'll use. Install before joining a room so you can keep using the same session.

- **Android** ? Open the browser menu and choose **Install app** or **Add to Home screen**.
- **iPhone or iPad** ? In Safari, tap **Share**, then **Add to Home Screen**. Enable **Open as Web App** if offered.
- **Desktop** ? In Chrome or Edge, look for the install action in the address bar or browser menu.

Launch Tinaoke from its icon to host or join a session. Installation is optional. If a page cannot load, reconnect and select **Try again**. Room access, queues and YouTube playback require an internet connection.

For local installation testing, use `npm run build` followed by `npm run start` on localhost. The service worker registers only in production builds. Other devices need HTTPS.

## Host walkthrough

### 1. Create or resume a room

Choose **Host a session** and sign in with your email and password. If you're new, register and follow the email verification prompt.

<img src="docs/screenshots/host-login.png" alt="Host sign-in form with password recovery and account creation links" width="330">

On the dashboard, enter a room name and choose **Create room**. Each host can have one active room at a time. If you already have one, choose **Resume session**. The room stays open until you end it manually.

### 2. Connect the shared screen

Keep room management open on your host device. The room has two different ways to connect.

| Who is connecting? | What to open | What happens next |
| --- | --- | --- |
| Singers | The room QR code or **Join a room** with the room code | Each singer chooses a name and color. |
| TV or shared computer | **Copy TV link**, then open it in the display's browser | The display waits for the host to approve it. |

1. On the TV, open [Tinaoke](https://tinaoke.vercel.app/), select **TV Display**, enter the room code and press **Connect to room** or Enter. You can also open the TV link, such as `https://tinaoke.vercel.app/room/WWRUSD/display`, using your own room code. To use another tab on the host computer, choose **Open here**.
2. When the screen says **Waiting for host approval**, return to **TV connection requests** on the host device. Check the request label and time, then select **Approve**. Decline unfamiliar requests.
3. While the TV is idle, select **Toggle full screen** to hide browser controls where supported. Leave the display tab open. If the browser blocks autoplay, select **Play on TV** on the shared screen.

Requests expire after five minutes. Choose **Request access again** if needed. Only one display can control playback at a time. **Approve transfer** moves playback authority to the new screen.

#### What appears on the TV

| Stage | What the room sees |
| --- | --- |
| Idle | Room name, code, join QR and the next reservation if available |
| Countdown | Singer, song, seconds remaining and who is up next |
| Playback | The YouTube player fills the browser window, including during pause and buffering. Check **Queue** on a phone for upcoming turns. |
| Score reveal | When enabled, the singer, song and entertainment score appear for five seconds with the next reservation if available. |

The video keeps its original proportions. Black bars can remain when the video and screen have different shapes.

### 3. Invite singers and start playback

Show the QR code or share the room code. To sing as the host, pick your own singer name and color in room management and select **Lock singer identity**. You can then [reserve songs like any other singer](#singer-walkthrough) while keeping host controls.

Once the display is connected and a song is queued, choose **Start**. The TV announces the singer and counts down. When a song finishes, playback advances automatically if another song is waiting. If the queue runs out, the next reservation starts the countdown automatically once the approved TV is ready. After **Stop playback**, the host must select **Start** again.

### 4. Manage the session

Use the host device for playback controls. The TV hides YouTube's control bar and disables player keyboard shortcuts. Use the remote for volume, fullscreen while idle, or **Play on TV** if prompted. Some TV browsers handle hardware media buttons separately.

If the song stalls, check **Playback**. **Buffering** with **TV connected** means the player reported buffering while the display was still registered as ready. The timer starts when this page observes buffering. Give YouTube time to resume. **TV disconnected** means the room has no active display connection. Check the TV browser and network before reconnecting.

**Playback** shows the connected browser and platform when available. This estimate can be shared by multiple devices. Use the request time to help identify the screen before approving a transfer.

You can reorder or remove pending songs. Once a countdown begins, that turn is locked in. Changes to countdown, scoring, or celebration sound apply to future turns.

| Host action | Result |
| --- | --- |
| **Pause** / **Resume** | Pause the current video or continue it. |
| **Skip** | End this turn and advance to the next song. |
| **Stop playback** | Return an unfinished song to the front of the queue. Select **Start** to play it again from the beginning. |
| **Retry song** | Try an unavailable video again, up to twice. Choose **Skip** to move on. |
| **Restart** | After an interruption, play the interrupted song from the beginning. |

### 5. End the night

Choose **End session**, then **End session permanently**. This stops playback, disconnects the display, and cancels unstarted reservations. **Closed rooms cannot be reopened.**

On the dashboard, choose **Closed sessions → View all** to open [session history](https://tinaoke.vercel.app/history). Only the host can review the closed room's singers, reservations, outcomes, and saved scores. Cancelled songs stay marked as cancelled. If YouTube details expire, the session record remains available.

## Singer walkthrough

### 1. Join from your phone

Scan the host's QR code or choose **Join a room** and enter the room code. Pick a unique display name of 2–24 characters and a color. Singers can share a color. Your choices are locked for this membership.

<img src="docs/screenshots/singer-join.png" alt="Singer join form with room code, singer name, color choices and badge preview" width="330">

### 2. Reserve a song

Choose **Find a song** on Home or open **Search**. Search by song title and artist, or paste a YouTube video link. Check the title and channel to pick the version you want. Videos play on the shared screen.

- **Reserve** adds the song to the end of the queue.
- **Priority** moves it to the front of the waiting list. It cannot interrupt a song or countdown.
- **Reserve anyway** confirms that you want the same YouTube video that's already queued or playing.

For example, if Ana is counting down and Ben and Cara are waiting, a priority reservation by Dani makes the order **Ana → Dani → Ben → Cara**.

### 3. Follow your turn

| Tab | What you can do |
| --- | --- |
| **Home** | Check the current performance and your next turn. |
| **Search** | Find and reserve another song. |
| **Queue** | See the room's upcoming songs in order. |
| **My Songs** | Prioritize or remove your pending songs and review your scores for this session. |

Watch the TV for your name and countdown. Sing along using the room's microphone and speakers. If you need to finish early, **Stop my song** ends your turn and advances the queue. Unlike the host's **Stop playback**, it does not return your song to the queue.

When scoring is enabled, a song that reaches its natural end earns a playful **70–100** score shown on the TV for five seconds. Scores are for entertainment only. Tinaoke does not listen to the microphone or evaluate your voice.

### 4. Leave the room

Closing the browser keeps your place. Use the same browser to return. Choosing **Leave room** cancels your pending reservations and ends your current performance if you're singing. Hosts can choose **Leave singer role** and keep managing the room.

## Developer setup

Tinaoke uses Next.js App Router, React, strict TypeScript, Tailwind CSS, shadcn/ui, and Lucide. Supabase provides authentication, PostgreSQL, and Realtime. Song discovery and playback use the official YouTube APIs.

1. Install dependencies with `npm ci`.
2. Copy [`.env.example`](.env.example) to `.env.local`. Set all four variables below, including the commented YouTube entry.
3. Follow the [Supabase setup guide](supabase/README.md). On a new project, apply the [SQL migrations](supabase/migrations) manually in numbered order. On an existing project, apply only outstanding migrations.
4. Run `npm run dev` and open [localhost:3000](http://localhost:3000). For a separate TV or phone, use an HTTPS address reachable from that device.

| Environment variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public client key for authentication and room access |
| `SUPABASE_SECRET_KEY` | Server-only display authorization |
| `YOUTUBE_API_KEY` | Server-only song search and video lookup |

Keep secret keys out of Git and browser code. On Vercel, set the variables for the intended environment **before building**. Redeploy after changing them. If login, registration, and password reset all report that authentication is unconfigured, check both public Supabase variables and confirm the deployment was created after the last change.

Run `npm run lint` for ESLint, `npm run build` for a production build, and `npm run start` to serve that build locally.

See the [specification index](README_SPECIFICATIONS.md) for product decisions, architecture, and [acceptance tests](docs/testing/acceptance_tests.md).

# Put the browser game on GitHub Pages

## Important

This ZIP is the **source and build scripts**, not a prebuilt offline game. The full generated game and APK are not included. The build downloads an external APK, verifies its SHA-256, and extracts its browser assets. It needs a working MediaFire link, Python 3.11+, and Pillow. If the upstream file changes or disappears, the build fails rather than using an unverified APK. Ensure you have the necessary permission to use and publish the game assets; a public Pages site makes those assets public.

The GitHub Actions workflow is provided but has **not** been run or verified on GitHub in this session. A GitHub account, permission to use GitHub Actions/Pages, and access to the upstream file are needed. GitHub Pages may not serve the locally prepared gzip files the same way as `serve.py`; load performance may differ.

## Upload the source

1. Extract the ZIP. The root must contain `build.py`, `README.md`, `.gitignore`, and `.github/workflows/deploy-pages.yml`. Hidden files such as `.github` and `.gitignore` must be included.
2. Create an empty GitHub repository.
3. From the extracted folder, using Git and your own account credentials, run:

   ```sh
   git init
   git add .
   git commit -m "Add browser game source"
   git branch -M main
   git remote add origin YOUR_REPOSITORY_URL
   git push -u origin main
   ```

   Replace `YOUR_REPOSITORY_URL` with the repository URL GitHub provides. If Git asks for your name, email, or authentication, use your own account settings. On Chromebook, local Git commands require a Linux development environment or another computer. You can also upload the extracted files through GitHub's website, but ensure the hidden `.github` directory and `.gitignore` are uploaded too; some file pickers hide them. Upload the **contents** of the extracted folder, not an extra enclosing folder.

## Publish (manual and optional)

1. In your repository, open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**. Make sure Actions are enabled for the repository.
2. Merging or pushing site/build files to `main` automatically runs **Actions → Build and deploy browser game**. You can also run it manually from **Actions → Build and deploy browser game → Run workflow** on `main`.
3. Wait for the build and deploy jobs to finish. The deployment job shows the Pages link. Run the workflow again after later changes.
4. If it fails, open the failed step's log. Common causes include blocked/changed upstream download, Pages or Actions permissions, or repository/account limits. The generated site is roughly 358 MiB in this build, so deployment can take time. The original `data.js` is about 62 MB; generated assets are a workflow artifact, not committed to the repository.

## Local test

```sh
python3 -m pip install -r requirements.txt
python3 build.py
python3 serve.py --port 8000
```

Then open `http://localhost:8000/` on the machine running the server. For a separately downloaded verified APK, use `python3 build.py --apk /path/to/base.apk`. Opening `index.html` directly will not work; use HTTP or a host such as Pages.

## Limits

Use **Chromebook performance** for the lower-memory setting. The optional 1080p-class mode was very slow in the available software-rendered test and may crash on low-end hardware. Some audio decoding errors remain. Lol and Ndx are optional recolors using existing fighter moves, **not** separate roster characters. Actual Chromebook hardware has not been tested.

A local subfolder simulation was tested with the game under `/repo/`: a match loaded and movement and jumping were observed. This is **not** a test of an actual GitHub Actions deployment.

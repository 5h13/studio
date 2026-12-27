# Local Studio for Pulse

This local renderer uses a built copy of the Shops Studio drawing and animation engine. Pulse passes the current Page brand kit, request copy, and selected catalog images directly to it. It creates PNG or silent 10-second MP4 files locally using Edge/Chrome; it does not call an AI service.

Supported requests: a product card/video with a selected real product photo, or an information/announcement card/video with an explicit headline and full card text. Images can be PNG or a short animated GIF. Image formats: 1080x1350 or 1080x1920 before GIF scaling. Video: 9:16 (exported at 720x1280). Product images use contain, including animated scenes. The worker holds missing photos, missing copy, unsupported format, or copy that does not fit legibly.

Pulse remains responsible for asset approval, scheduled posting, and page permissions. The existing approval configuration is unchanged. Real-world photos or footage cannot be invented by this renderer.

The `engine` directory was built from the local Shops Studio module, including its bundled dependencies and fonts. Rebuild and re-test this copy when updating the Shops Studio source; this installation does not fetch code from the network.

App campaign cards use the app-specific still-image layout with one verified demo screenshot, the connected app name, logo, brand color and approved headline. The image is contained without cropping. Missing or unsupported screenshots and unreadable headlines fail so Pulse can hold the post for media review. Product and notice layouts remain unchanged.

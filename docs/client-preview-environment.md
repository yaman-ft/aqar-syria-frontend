# Client Preview Environment

The backend repository owns the preview lifecycle scripts:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File C:\laragon\www\aqar-syria-backend-main\scripts\preview\start-preview.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File C:\laragon\www\aqar-syria-backend-main\scripts\preview\stop-preview.ps1
```

The Angular preview uses `proxy.conf.json` for `/api/**` and `/sanctum/**`, a local Basic Auth gateway, and the same public HTTPS origin as Laravel. It displays `DEMO / نسخة تجريبية` only on a `trycloudflare.com` hostname and does not change production behavior.

Preview state, access credentials, logs and the Cloudflare executable are kept outside the repository in the backend `.preview` directory. Do not commit or publish them.

The final external HTTPS check was not accepted because the generated Quick Tunnel hostname returned public DNS NXDOMAIN/Cloudflare 530 in the current network. Local Angular/Laravel integration and the frontend test/build/lint/format checks passed. See the backend document for the complete service, account and security contract.

export class VisualizerUploadError extends Error {
    status;
    step;
    constructor(message, status, step) {
        super(message);
        this.status = status;
        this.step = step;
    }
}
async function readError(res, fallback) {
    try {
        const j = (await res.json());
        return j.error || fallback;
    }
    catch {
        return fallback;
    }
}
export async function sendVisualizer(input) {
    const f = input.fetchImpl ?? fetch;
    const base = input.baseUrl ?? '';
    const common = { 'content-type': 'application/json', ...(input.headers ?? {}) };
    const track = `${base}/api/tracks/${input.trackId}/visualizer`;
    input.onProgress?.('presign');
    const pre = await f(`${track}/presign`, { method: 'POST', headers: common, body: JSON.stringify({ size_bytes: input.file.size }) });
    if (!pre.ok)
        throw new VisualizerUploadError(await readError(pre, 'Could not start the upload'), pre.status, 'presign');
    const signed = (await pre.json());
    input.onProgress?.('upload');
    // A same-origin URL (local dev) takes the session / token; a presigned bucket URL must carry neither.
    const sameOrigin = signed.uploadUrl.startsWith('/');
    const put = await f(sameOrigin ? `${base}${signed.uploadUrl}` : signed.uploadUrl, {
        method: signed.method,
        headers: { ...signed.headers, ...(sameOrigin ? input.headers ?? {} : {}) },
        body: input.file,
    });
    if (!put.ok)
        throw new VisualizerUploadError(await readError(put, 'The upload failed'), put.status, 'upload');
    input.onProgress?.('register');
    const reg = await f(track, {
        method: 'POST',
        headers: common,
        body: JSON.stringify({
            upload_id: signed.uploadId,
            aspect: input.aspect,
            length_s: input.lengthSeconds,
            stage: input.stage ?? null,
            look: input.look ?? null,
            source: input.source ?? 'studio-web',
            cue_sheet: input.cueSheet ?? null,
        }),
    });
    if (!reg.ok)
        throw new VisualizerUploadError(await readError(reg, 'Could not save the visualizer'), reg.status, 'register');
    return (await reg.json()).visualizer;
}

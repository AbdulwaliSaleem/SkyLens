export async function startCamera(video: HTMLVideoElement): Promise<void> {
    if(!navigator.mediaDevices?.getUserMedia) {
        throw new Error ('This browser cannot open the camera. Use Chrome or safari over HTTPS.');
    }
    
    const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
        },
    });

    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;
    await video.play();
    }
export function cameraErrorMessage(err: unknown): string {
    if (err instanceof DOMException) {
        if (err.name === 'NotAllowedError') return 'Camera permission was denied. Allow it in your browser settings, then reload.';
        if (err.name === 'NotFoundError') return 'No camera was found on this device.';
        if (err.name === 'NotReadableError') return 'Another app is using the camera.';
    }
    return err instanceof Error ? err.message : 'Could not start the camera.';
}
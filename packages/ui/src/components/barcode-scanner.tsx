"use client";

import * as React from "react";
import { Camera, CameraOff, Keyboard, ScanLine } from "lucide-react";
import { cn } from "../lib/utils";
import { Button } from "./button";
import { Badge } from "./badge";

interface BarcodeScannerProps {
  onScan: (code: string) => void;
  onError?: (err: Error) => void;
  enabled?: boolean;
  className?: string;
}

// USB HID keyboard scanner listener hook
function useUSBScannerListener(
  onScan: (code: string) => void,
  enabled: boolean
) {
  const bufferRef = React.useRef<string>("");
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    if (!enabled) return;

    // USB scanners emit rapid keystrokes (< 50ms apart) ending with Enter
    const SCANNER_DEBOUNCE_MS = 50;
    const MIN_BARCODE_LENGTH = 3;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is typing in an input/textarea
      const target = e.target as HTMLElement;
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable
      ) {
        return;
      }

      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }

      if (e.key === "Enter") {
        const code = bufferRef.current.trim();
        if (code.length >= MIN_BARCODE_LENGTH) {
          onScan(code);
        }
        bufferRef.current = "";
        return;
      }

      // Only append printable characters
      if (e.key.length === 1) {
        bufferRef.current += e.key;
      }

      // If no new key arrives within debounce time, clear buffer
      timerRef.current = setTimeout(() => {
        bufferRef.current = "";
      }, SCANNER_DEBOUNCE_MS * 10);
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [onScan, enabled]);
}

// Camera scanner component using @zxing/browser
function CameraScanner({
  onScan,
  onError,
  className,
}: {
  onScan: (code: string) => void;
  onError?: (err: Error) => void;
  className?: string;
}) {
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const readerRef = React.useRef<{
    decodeFromVideoDevice: (
      deviceId: string | undefined,
      video: HTMLVideoElement,
      callback: (result: { getText: () => string } | null, error?: Error) => void
    ) => Promise<{ stop: () => void }>;
  } | null>(null);
  const controlsRef = React.useRef<{ stop: () => void } | null>(null);
  const [cameraActive, setCameraActive] = React.useState(false);
  const [cameraError, setCameraError] = React.useState<string | null>(null);

  const startCamera = React.useCallback(async () => {
    setCameraError(null);
    try {
      // Dynamically import to avoid SSR issues
      const { BrowserMultiFormatReader } = await import("@zxing/browser");
      const reader = new BrowserMultiFormatReader();
      readerRef.current = reader as typeof readerRef.current;

      if (!videoRef.current) return;

      const controls = await reader.decodeFromVideoDevice(
        undefined,
        videoRef.current,
        (result, error) => {
          if (result) {
            onScan(result.getText());
          }
          if (error && !(error.message?.includes("NotFoundException"))) {
            // NotFoundException is normal (no barcode in frame)
            onError?.(error);
          }
        }
      );
      controlsRef.current = controls;
      setCameraActive(true);
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      setCameraError(error.message);
      onError?.(error);
    }
  }, [onScan, onError]);

  const stopCamera = React.useCallback(() => {
    controlsRef.current?.stop();
    controlsRef.current = null;
    setCameraActive(false);
  }, []);

  React.useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  return (
    <div className={cn("relative overflow-hidden rounded-lg border bg-black", className)}>
      {/* Video element */}
      <video
        ref={videoRef}
        className="w-full aspect-video object-cover"
        muted
        playsInline
      />

      {/* Scanning overlay */}
      {cameraActive && (
        <div className="absolute inset-0 pointer-events-none">
          {/* Corner brackets */}
          <div className="absolute inset-8 border-2 border-transparent">
            {/* Top-left */}
            <div className="absolute top-0 left-0 w-8 h-8 border-t-2 border-l-2 border-primary" />
            {/* Top-right */}
            <div className="absolute top-0 right-0 w-8 h-8 border-t-2 border-r-2 border-primary" />
            {/* Bottom-left */}
            <div className="absolute bottom-0 left-0 w-8 h-8 border-b-2 border-l-2 border-primary" />
            {/* Bottom-right */}
            <div className="absolute bottom-0 right-0 w-8 h-8 border-b-2 border-r-2 border-primary" />
          </div>
          {/* Scan line */}
          <div className="absolute left-8 right-8 top-1/2 h-0.5 bg-primary/70 animate-pulse" />
        </div>
      )}

      {/* Placeholder when not active */}
      {!cameraActive && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 text-white gap-3">
          <ScanLine className="h-12 w-12 opacity-40" />
          <p className="text-sm opacity-60">Camera inactive</p>
          {cameraError && (
            <p className="text-xs text-red-400 px-4 text-center">{cameraError}</p>
          )}
        </div>
      )}

      {/* Controls */}
      <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-2">
        {!cameraActive ? (
          <Button size="sm" onClick={startCamera} className="shadow-lg">
            <Camera className="h-4 w-4 mr-1.5" />
            Start Camera
          </Button>
        ) : (
          <Button size="sm" variant="secondary" onClick={stopCamera} className="shadow-lg">
            <CameraOff className="h-4 w-4 mr-1.5" />
            Stop Camera
          </Button>
        )}
      </div>
    </div>
  );
}

export function BarcodeScanner({
  onScan,
  onError,
  enabled = true,
  className,
}: BarcodeScannerProps) {
  const [mode, setMode] = React.useState<"camera" | "usb">("usb");
  const [lastScanned, setLastScanned] = React.useState<string | null>(null);

  const handleScan = React.useCallback(
    (code: string) => {
      setLastScanned(code);
      onScan(code);
    },
    [onScan]
  );

  useUSBScannerListener(handleScan, enabled && mode === "usb");

  return (
    <div className={cn("space-y-3", className)}>
      {/* Mode selector */}
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant={mode === "usb" ? "default" : "outline"}
          onClick={() => setMode("usb")}
        >
          <Keyboard className="h-4 w-4 mr-1.5" />
          USB Scanner
        </Button>
        <Button
          size="sm"
          variant={mode === "camera" ? "default" : "outline"}
          onClick={() => setMode("camera")}
        >
          <Camera className="h-4 w-4 mr-1.5" />
          Camera
        </Button>
      </div>

      {/* Camera mode */}
      {mode === "camera" && enabled && (
        <CameraScanner onScan={handleScan} onError={onError} />
      )}

      {/* USB mode indicator */}
      {mode === "usb" && (
        <div className="flex items-center gap-3 rounded-lg border border-dashed p-4 bg-muted/40">
          <div
            className={cn(
              "h-3 w-3 rounded-full flex-shrink-0",
              enabled ? "bg-green-500 animate-pulse" : "bg-slate-400"
            )}
          />
          <div>
            <p className="text-sm font-medium">
              {enabled ? "Listening for USB scanner input..." : "Scanner disabled"}
            </p>
            <p className="text-xs text-muted-foreground">
              Scan a barcode with your USB scanner. Make sure focus is not inside a text field.
            </p>
          </div>
        </div>
      )}

      {/* Last scanned */}
      {lastScanned && (
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Last scan:</span>
          <Badge variant="secondary" className="font-mono">
            {lastScanned}
          </Badge>
        </div>
      )}
    </div>
  );
}

export type { BarcodeScannerProps };

import argparse
import json
import os
import sys

CLASS_NAMES = {
    0: "Damaged Road issues",
    1: "Pothole Issues",
    2: "Illegal Parking Issues",
    3: "Broken Road Sign Issues",
    4: "Fallen trees",
    5: "Littering/Garbage on Public Places",
    6: "Vandalism Issues",
    7: "Dead Animal Pollution",
    8: "Damaged concrete structures",
    9: "Damaged Electric wires and poles",
}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", required=True)
    parser.add_argument("--conf", type=float, default=0.40)
    args = parser.parse_args()

    # Load Ultralytics + model ONCE at startup (redirect any import/settings chatter to stderr)
    orig_stdout = sys.stdout
    sys.stdout = sys.stderr
    try:
        import numpy as np
        from ultralytics import YOLO

        model = YOLO(args.model)
        # Warm up PyTorch/YOLO kernels once at startup so the very first photo is ~100ms
        model.predict(source=np.zeros((64, 64, 3), dtype=np.uint8), imgsz=640, verbose=False)
    finally:
        sys.stdout = orig_stdout

    print(json.dumps({"ready": True, "model_file": os.path.basename(args.model)}), flush=True)

    for raw_line in sys.stdin:
        line = raw_line.strip()
        if not line:
            continue
        req_id = None
        try:
            payload = json.loads(line)
            req_id = payload.get("id")
            image_path = payload["image"]
            conf = float(payload.get("conf", args.conf))

            orig_stdout = sys.stdout
            sys.stdout = sys.stderr
            try:
                results = model.predict(
                    source=image_path,
                    conf=conf,
                    imgsz=640,
                    verbose=False,
                )
            finally:
                sys.stdout = orig_stdout

            r = results[0]
            h, w = r.orig_shape
            detections = []
            for box in r.boxes:
                cls_id = int(box.cls[0].item())
                box_conf = float(box.conf[0].item())
                x1, y1, x2, y2 = [float(v) for v in box.xyxy[0].tolist()]
                detections.append(
                    {
                        "class_id": cls_id,
                        "class_name": model.names.get(
                            cls_id, CLASS_NAMES.get(cls_id, f"Class {cls_id}")
                        ),
                        "confidence": round(box_conf, 4),
                        "bbox": [round(x1, 1), round(y1, 1), round(x2, 1), round(y2, 1)],
                        "norm_bbox": [
                            round(x1 / w, 4),
                            round(y1 / h, 4),
                            round(x2 / w, 4),
                            round(y2 / h, 4),
                        ],
                    }
                )
            detections.sort(key=lambda d: d["confidence"], reverse=True)

            print(
                json.dumps(
                    {
                        "id": req_id,
                        "mode": "yolo",
                        "model_file": os.path.basename(args.model),
                        "image_width": int(w),
                        "image_height": int(h),
                        "detections": detections,
                    }
                ),
                flush=True,
            )
        except Exception as exc:
            print(json.dumps({"id": req_id, "error": str(exc)}), flush=True)


if __name__ == "__main__":
    main()

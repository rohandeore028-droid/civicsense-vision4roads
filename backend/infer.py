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


def run_yolo(image_path, model_path, conf_threshold=0.25):
    orig_stdout = sys.stdout
    sys.stdout = sys.stderr
    try:
        from ultralytics import YOLO

        model = YOLO(model_path)
        results = model.predict(source=image_path, conf=conf_threshold, verbose=False)
    finally:
        sys.stdout = orig_stdout
    r = results[0]
    h, w = r.orig_shape
    detections = []
    for box in r.boxes:
        cls_id = int(box.cls[0].item())
        conf = float(box.conf[0].item())
        x1, y1, x2, y2 = [float(v) for v in box.xyxy[0].tolist()]
        detections.append(
            {
                "class_id": cls_id,
                "class_name": model.names.get(cls_id, CLASS_NAMES.get(cls_id, f"Class {cls_id}")),
                "confidence": round(conf, 4),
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
    return {
        "mode": "yolo",
        "model_file": os.path.basename(model_path),
        "image_width": int(w),
        "image_height": int(h),
        "detections": detections,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--image", required=True)
    parser.add_argument("--model", required=True)
    parser.add_argument("--conf", type=float, default=0.40)
    args = parser.parse_args()

    try:
        output = run_yolo(args.image, args.model, conf_threshold=args.conf)
        print(json.dumps(output))
    except Exception as exc:
        print(json.dumps({"error": f"YOLO inference failed: {exc}"}), file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()

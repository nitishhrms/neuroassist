import cv2
import mediapipe as mp
import numpy as np

mp_pose = mp.solutions.pose
mp_drawing = mp.solutions.drawing_utils


def analyze_video(input_path: str, output_path: str) -> dict:
    cap = cv2.VideoCapture(input_path)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))

    fourcc = cv2.VideoWriter_fourcc(*"avc1")
    out = cv2.VideoWriter(output_path, fourcc, fps, (width, height))
    if not out.isOpened():
        fourcc = cv2.VideoWriter_fourcc(*"mp4v")
        out = cv2.VideoWriter(output_path, fourcc, fps, (width, height))

    joint_positions: list[dict] = []

    with mp_pose.Pose(min_detection_confidence=0.5, min_tracking_confidence=0.5) as pose:
        while cap.isOpened():
            ret, frame = cap.read()
            if not ret:
                break

            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            results = pose.process(rgb)

            if results.pose_landmarks:
                mp_drawing.draw_landmarks(
                    frame,
                    results.pose_landmarks,
                    mp_pose.POSE_CONNECTIONS,
                    mp_drawing.DrawingSpec(color=(0, 255, 255), thickness=2, circle_radius=3),
                    mp_drawing.DrawingSpec(color=(0, 128, 255), thickness=2),
                )
                lm = results.pose_landmarks.landmark
                joint_positions.append({
                    "left_wrist":     (lm[mp_pose.PoseLandmark.LEFT_WRIST].x,     lm[mp_pose.PoseLandmark.LEFT_WRIST].y),
                    "right_wrist":    (lm[mp_pose.PoseLandmark.RIGHT_WRIST].x,    lm[mp_pose.PoseLandmark.RIGHT_WRIST].y),
                    "left_elbow":     (lm[mp_pose.PoseLandmark.LEFT_ELBOW].x,     lm[mp_pose.PoseLandmark.LEFT_ELBOW].y),
                    "right_elbow":    (lm[mp_pose.PoseLandmark.RIGHT_ELBOW].x,    lm[mp_pose.PoseLandmark.RIGHT_ELBOW].y),
                    "left_shoulder":  (lm[mp_pose.PoseLandmark.LEFT_SHOULDER].x,  lm[mp_pose.PoseLandmark.LEFT_SHOULDER].y),
                    "right_shoulder": (lm[mp_pose.PoseLandmark.RIGHT_SHOULDER].x, lm[mp_pose.PoseLandmark.RIGHT_SHOULDER].y),
                })

            out.write(frame)

    cap.release()
    out.release()

    return _compute_metrics(joint_positions)


def _compute_metrics(positions: list[dict]) -> dict:
    if not positions:
        return {}

    def series(joint, axis):
        idx = 0 if axis == "x" else 1
        return [p[joint][idx] for p in positions if joint in p]

    def tremor(s):
        diffs = np.abs(np.diff(s))
        return float(np.mean(diffs)) if len(diffs) else 0.0

    def rom(s):
        return float(max(s) - min(s)) if s else 0.0

    def symmetry(left_s, right_s):
        if not left_s or not right_s:
            return 1.0
        return float(1 - abs(np.mean(left_s) - np.mean(right_s)))

    lw_y = series("left_wrist", "y")
    rw_y = series("right_wrist", "y")
    lw_x = series("left_wrist", "x")
    rw_x = series("right_wrist", "x")

    return {
        "tremor_index":          round((tremor(lw_x) + tremor(rw_x)) / 2, 4),
        "range_of_motion":       round((rom(lw_y) + rom(rw_y)) / 2, 4),
        "symmetry_score":        round(symmetry(lw_y, rw_y), 4),
        "rep_speed_consistency": round(max(0.0, min(1.0, 1 - np.std(np.diff(lw_y)))) if len(lw_y) > 2 else 1.0, 4),
        "frame_count":           len(positions),
    }

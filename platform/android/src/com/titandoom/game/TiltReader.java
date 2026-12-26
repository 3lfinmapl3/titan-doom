package com.titandoom.game;

import android.app.Activity;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;

/**
 * How the phone is held, for the hangar view. Uses the best sensor the phone
 * has: gyroscope based, compass based, or gravity alone. Runs only while the
 * game is on screen, and needs no permission. Nothing is stored or sent.
 */
final class TiltReader implements SensorEventListener {
    private static final int[] BEST_FIRST = {
        Sensor.TYPE_GAME_ROTATION_VECTOR, Sensor.TYPE_ROTATION_VECTOR, Sensor.TYPE_GRAVITY, Sensor.TYPE_ACCELEROMETER,
    };
    /** Stands in for north when only gravity is known: turning on the spot goes unnoticed, tilting doesn't. */
    private static final float[] NO_NORTH = {0, 1, 0};
    /** Share of a new gravity reading that counts, against jitter. */
    private static final float SMOOTH = 0.2f;

    private final Activity activity;
    private final SensorManager sensors;
    private final float[] matrix = new float[9];
    private float[] gravity;
    /** Written by the sensor, read by the page's thread. */
    private volatile String reading = "";

    TiltReader(Activity activity) {
        this.activity = activity;
        sensors = (SensorManager) activity.getSystemService(Activity.SENSOR_SERVICE);
    }

    void start() {
        if (sensors == null) return;
        for (int type : BEST_FIRST) {
            Sensor s = sensors.getDefaultSensor(type);
            if (s != null && sensors.registerListener(this, s, SensorManager.SENSOR_DELAY_GAME)) return;
        }
    }

    void stop() {
        if (sensors != null) sensors.unregisterListener(this);
        gravity = null;
        reading = "";
    }

    /** "screen angle, then the 3x3 device-to-world matrix, rows first", or "" without a reading. */
    String reading() {
        return reading;
    }

    @Override
    public void onSensorChanged(SensorEvent e) {
        int type = e.sensor.getType();
        if (type == Sensor.TYPE_GRAVITY || type == Sensor.TYPE_ACCELEROMETER) {
            if (gravity == null) gravity = e.values.clone();
            for (int i = 0; i < 3; i++) gravity[i] += (e.values[i] - gravity[i]) * SMOOTH;
            if (!SensorManager.getRotationMatrix(matrix, null, gravity, NO_NORTH)) return;
        } else {
            SensorManager.getRotationMatrixFromVector(matrix, e.values);
        }
        StringBuilder s = new StringBuilder(120).append(activity.getWindowManager().getDefaultDisplay().getRotation() * 90);
        for (float v : matrix) s.append(',').append(v);
        reading = s.toString();
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {
        // Relative turns stay usable at any accuracy.
    }
}

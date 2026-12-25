package com.darderdor.batagorslayer;

import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.games.AchievementsClient;
import com.google.android.gms.games.GamesSignInClient;
import com.google.android.gms.games.LeaderboardsClient;
import com.google.android.gms.games.PlayGames;
import com.google.android.gms.games.PlayGamesSdk;

@CapacitorPlugin(name = "Gpgs")
public class GpgsPlugin extends Plugin {
    private boolean sdkInitialized = false;
    private boolean signedIn = false;
    private String playerName = "";

    private boolean isConfigured() {
        if (getContext() == null) return false;
        String enabled = getContext().getString(R.string.gpgs_enabled);
        String appId = getContext().getString(R.string.gpgs_app_id);
        return "true".equalsIgnoreCase(enabled)
            && appId != null
            && !appId.trim().isEmpty()
            && !appId.startsWith("0000");
    }

    private void ensureInitialized() {
        if (sdkInitialized || !isConfigured()) return;
        try {
            PlayGamesSdk.initialize(getContext());
            sdkInitialized = true;
        } catch (Throwable ignored) {
            sdkInitialized = false;
        }
    }

    @Override
    public void load() {
        super.load();
        ensureInitialized();
        if (sdkInitialized && getActivity() != null) {
            try {
                GamesSignInClient client = PlayGames.getGamesSignInClient(getActivity());
                client.isAuthenticated().addOnCompleteListener(task -> {
                    boolean ok = task.isSuccessful()
                        && task.getResult() != null
                        && task.getResult().isAuthenticated();
                    signedIn = ok;
                    if (ok && getActivity() != null) {
                        PlayGames.getPlayersClient(getActivity())
                            .getCurrentPlayer()
                            .addOnSuccessListener(player -> {
                                if (player != null && player.getDisplayName() != null) {
                                    playerName = player.getDisplayName();
                                }
                            });
                    }
                });
            } catch (Throwable ignored) {
                signedIn = false;
            }
        }
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        boolean configured = isConfigured();
        JSObject ret = new JSObject();
        ret.put("supported", true);
        ret.put("configured", configured);
        ret.put("signedIn", configured && signedIn);
        if (playerName != null && !playerName.isEmpty()) {
            ret.put("playerName", playerName);
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void signIn(PluginCall call) {
        if (!isConfigured() || getActivity() == null) {
            JSObject ret = new JSObject();
            ret.put("signedIn", false);
            call.resolve(ret);
            return;
        }
        ensureInitialized();
        try {
            GamesSignInClient client = PlayGames.getGamesSignInClient(getActivity());
            client.signIn().addOnCompleteListener(task -> {
                boolean ok = task.isSuccessful()
                    && task.getResult() != null
                    && task.getResult().isAuthenticated();
                signedIn = ok;
                JSObject ret = new JSObject();
                ret.put("signedIn", ok);
                if (ok && getActivity() != null) {
                    PlayGames.getPlayersClient(getActivity())
                        .getCurrentPlayer()
                        .addOnSuccessListener(player -> {
                            if (player != null && player.getDisplayName() != null) {
                                playerName = player.getDisplayName();
                                ret.put("playerName", playerName);
                            }
                            call.resolve(ret);
                        })
                        .addOnFailureListener(e -> call.resolve(ret));
                } else {
                    call.resolve(ret);
                }
            });
        } catch (Throwable t) {
            JSObject ret = new JSObject();
            ret.put("signedIn", false);
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void submitScore(PluginCall call) {
        String leaderboardId = call.getString("leaderboardId", "");
        long score = Math.max(0L, call.getInt("score", 0));
        if (!isConfigured() || !signedIn || getActivity() == null || leaderboardId == null || leaderboardId.isEmpty() || leaderboardId.startsWith("REPLACE_")) {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            call.resolve(ret);
            return;
        }
        try {
            LeaderboardsClient client = PlayGames.getLeaderboardsClient(getActivity());
            client.submitScore(leaderboardId, score);
            JSObject ret = new JSObject();
            ret.put("ok", true);
            call.resolve(ret);
        } catch (Throwable t) {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void unlockAchievement(PluginCall call) {
        String achievementId = call.getString("achievementId", "");
        if (!isConfigured() || !signedIn || getActivity() == null || achievementId == null || achievementId.isEmpty() || achievementId.startsWith("REPLACE_")) {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            call.resolve(ret);
            return;
        }
        try {
            AchievementsClient client = PlayGames.getAchievementsClient(getActivity());
            client.unlock(achievementId);
            JSObject ret = new JSObject();
            ret.put("ok", true);
            call.resolve(ret);
        } catch (Throwable t) {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void showLeaderboards(PluginCall call) {
        if (!isConfigured() || !signedIn || getActivity() == null) {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            call.resolve(ret);
            return;
        }
        try {
            PlayGames.getLeaderboardsClient(getActivity())
                .getAllLeaderboardsIntent()
                .addOnSuccessListener(intent -> startActivityForResult(call, intent, "handleOverlayResult"))
                .addOnFailureListener(e -> {
                    JSObject ret = new JSObject();
                    ret.put("ok", false);
                    call.resolve(ret);
                });
        } catch (Throwable t) {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void showAchievements(PluginCall call) {
        if (!isConfigured() || !signedIn || getActivity() == null) {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            call.resolve(ret);
            return;
        }
        try {
            PlayGames.getAchievementsClient(getActivity())
                .getAchievementsIntent()
                .addOnSuccessListener(intent -> startActivityForResult(call, intent, "handleOverlayResult"))
                .addOnFailureListener(e -> {
                    JSObject ret = new JSObject();
                    ret.put("ok", false);
                    call.resolve(ret);
                });
        } catch (Throwable t) {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            call.resolve(ret);
        }
    }

    @ActivityCallback
    private void handleOverlayResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject ret = new JSObject();
        ret.put("ok", true);
        call.resolve(ret);
    }
}

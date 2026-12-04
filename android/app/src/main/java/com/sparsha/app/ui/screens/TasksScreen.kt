package com.sparsha.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sparsha.app.ui.theme.CosmicLatte
import com.sparsha.app.ui.theme.DeepBurgundy
import com.sparsha.app.ui.theme.EspressoCharcoal
import com.sparsha.app.ui.theme.FrostedWhite
import com.sparsha.app.ui.theme.MochaCream
import com.sparsha.app.ui.theme.SoftSage
import com.sparsha.app.ui.theme.WarmIvory
import com.sparsha.app.ui.viewmodel.SparshaUiState
import kotlinx.coroutines.delay

@Composable
fun TasksScreen(
    state: SparshaUiState,
    onLogAction: (taskId: String, status: String, logId: String?, note: String?, spentSeconds: Int?) -> Unit,
    onBack: () -> Unit,
) {
    val isTe = state.language == "te"
    var activeTaskId by remember(state.focusedTaskId) { mutableStateOf(state.focusedTaskId) }
    var activeDuration by remember { mutableIntStateOf(60) }
    var secondsLeft by remember { mutableIntStateOf(0) }
    var noteDraft by remember { mutableStateOf("") }

    LaunchedEffect(activeTaskId, secondsLeft) {
        if (activeTaskId != null && secondsLeft > 0) {
            delay(1000L)
            secondsLeft -= 1
        }
    }

    val completedIds = state.taskLogs.filter { it.status == "completed" }.map { it.taskId }.toSet()
    val progress = if (state.tasks.isEmpty()) 0f else completedIds.size.toFloat() / state.tasks.size

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(colors = listOf(WarmIvory, MochaCream.copy(alpha = 0.35f)))
            )
            .statusBarsPadding()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Surface(
            shape = RoundedCornerShape(24.dp),
            color = FrostedWhite,
            border = BorderStroke(1.dp, CosmicLatte),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 8.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                IconButton(onClick = onBack) {
                    Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back", tint = EspressoCharcoal)
                }
                Text(
                    text = if (isTe) "ప్రశాంతమైన చిన్న పనులు" else "Gentle Wellness Activities",
                    fontWeight = FontWeight.Bold,
                    color = EspressoCharcoal,
                    fontSize = 15.sp,
                )
                Text(
                    text = "${completedIds.size}/${state.tasks.size.coerceAtLeast(8)}",
                    fontWeight = FontWeight.Bold,
                    color = DeepBurgundy,
                    fontSize = 12.sp,
                    modifier = Modifier.padding(end = 10.dp),
                )
            }
        }

        LinearProgressIndicator(
            progress = { progress },
            color = DeepBurgundy,
            trackColor = CosmicLatte.copy(alpha = 0.45f),
            modifier = Modifier.fillMaxWidth(),
        )

        Text(
            text = if (isTe) "ఒత్తిడి లేని ఐచ్ఛిక విరామ పనులు (వైద్య చికిత్స కాదు)" else "Optional low-pressure breaks — zero reminders, not medical advice.",
            fontSize = 12.sp,
            color = EspressoCharcoal.copy(alpha = 0.72f),
        )

        if (state.loadingTasks) {
            CircularProgressIndicator(color = DeepBurgundy, modifier = Modifier.align(Alignment.CenterHorizontally))
        } else {
            state.tasks.forEach { task ->
                val isActive = activeTaskId == task.id
                val doneBefore = task.id in completedIds
                Surface(
                    shape = RoundedCornerShape(22.dp),
                    color = FrostedWhite,
                    border = BorderStroke(if (isActive) 2.dp else 1.dp, if (isActive) DeepBurgundy else CosmicLatte),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(task.title, fontWeight = FontWeight.Bold, color = EspressoCharcoal, fontSize = 15.sp)
                            Surface(
                                shape = RoundedCornerShape(50),
                                color = if (doneBefore) SoftSage.copy(alpha = 0.5f) else MochaCream,
                            ) {
                                Text(
                                    text = if (doneBefore) "Done" else "${task.durationSeconds}s",
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = EspressoCharcoal,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 3.dp),
                                )
                            }
                        }
                        Text(task.description, fontSize = 12.sp, color = EspressoCharcoal.copy(alpha = 0.78f))

                        if (isActive) {
                            Text("Timer: ${secondsLeft}s remaining", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = DeepBurgundy)
                            task.steps.forEachIndexed { idx, step ->
                                Text("${idx + 1}. $step", fontSize = 12.sp, color = EspressoCharcoal)
                            }
                            if (task.id == "write-thoughts") {
                                OutlinedTextField(
                                    value = noteDraft,
                                    onValueChange = { noteDraft = it },
                                    placeholder = { Text("Optional private thoughts...") },
                                    modifier = Modifier.fillMaxWidth(),
                                )
                            }
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Button(
                                    onClick = {
                                        val spent = (activeDuration - secondsLeft).coerceAtLeast(0)
                                        onLogAction(task.id, "completed", null, noteDraft.takeIf { it.isNotBlank() }, spent)
                                        activeTaskId = null
                                        noteDraft = ""
                                    },
                                    colors = ButtonDefaults.buttonColors(containerColor = DeepBurgundy, contentColor = WarmIvory),
                                ) {
                                    Text("Complete")
                                }
                                OutlinedButton(onClick = {
                                    onLogAction(task.id, "skipped", null, null, null)
                                    activeTaskId = null
                                }) {
                                    Text("Skip", color = EspressoCharcoal)
                                }
                                OutlinedButton(onClick = {
                                    onLogAction(task.id, "cancelled", null, null, null)
                                    activeTaskId = null
                                }) {
                                    Text("Cancel", color = DeepBurgundy)
                                }
                            }
                        } else {
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Button(
                                    onClick = {
                                        activeTaskId = task.id
                                        activeDuration = task.durationSeconds
                                        secondsLeft = task.durationSeconds
                                        onLogAction(task.id, "started", null, null, null)
                                    },
                                    colors = ButtonDefaults.buttonColors(containerColor = DeepBurgundy, contentColor = WarmIvory),
                                ) {
                                    Text(if (doneBefore) "Restart" else "Start")
                                }
                                OutlinedButton(onClick = {
                                    onLogAction(task.id, "skipped", null, null, null)
                                }) {
                                    Text("Skip", color = EspressoCharcoal)
                                }
                            }
                        }
                    }
                }
            }
        }

        Surface(
            shape = RoundedCornerShape(22.dp),
            color = Color.White.copy(alpha = 0.85f),
            border = BorderStroke(1.dp, CosmicLatte),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text("Activity History", fontWeight = FontWeight.Bold, color = EspressoCharcoal, fontSize = 14.sp)
                if (state.taskLogs.isEmpty()) {
                    Text("No activities logged yet.", fontSize = 12.sp, color = EspressoCharcoal.copy(alpha = 0.65f))
                } else {
                    state.taskLogs.take(10).forEach { log ->
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text(log.taskId, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = EspressoCharcoal)
                            Text(log.status.uppercase(), fontSize = 11.sp, fontWeight = FontWeight.Bold, color = DeepBurgundy)
                        }
                    }
                }
            }
        }
    }
}

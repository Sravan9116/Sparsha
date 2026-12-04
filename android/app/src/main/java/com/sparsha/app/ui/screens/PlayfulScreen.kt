package com.sparsha.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sparsha.app.ui.components.MiniGameCard
import com.sparsha.app.ui.theme.CosmicLatte
import com.sparsha.app.ui.theme.DeepBurgundy
import com.sparsha.app.ui.theme.DustyRose
import com.sparsha.app.ui.theme.EspressoCharcoal
import com.sparsha.app.ui.theme.FrostedWhite
import com.sparsha.app.ui.theme.MochaCream
import com.sparsha.app.ui.theme.WarmIvory
import com.sparsha.app.ui.viewmodel.SparshaUiState

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun PlayfulScreen(
    state: SparshaUiState,
    onFetchGame: (String?) -> Unit,
    onBackToChat: () -> Unit,
) {
    val isTe = state.language == "te"
    var selectedType by remember { mutableStateOf<String?>(null) }
    var score by remember { mutableIntStateOf(0) }
    var rounds by remember { mutableIntStateOf(0) }

    val filters = listOf(
        null to if (isTe) "ఏదైనా" else "Surprise",
        "riddle" to if (isTe) "పొడుపుకథలు" else "Riddles",
        "would_you_rather" to if (isTe) "ఏది ఎంచుకుంటారు" else "Would You Rather",
        "word_game" to if (isTe) "పదాల ఆట" else "Word Games",
        "memory_challenge" to if (isTe) "జ్ఞాపకశక్తి" else "Memory",
        "trivia" to if (isTe) "ట్రివియా" else "Trivia",
        "quick_quiz" to if (isTe) "క్విజ్" else "Quick Quiz",
        "emoji_guess" to if (isTe) "ఎమోజీ గెస్" else "Emoji Guess",
        "joke" to if (isTe) "జోక్స్" else "Jokes",
    )

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    colors = listOf(
                        WarmIvory,
                        DustyRose.copy(alpha = 0.14f),
                        MochaCream.copy(alpha = 0.35f),
                    )
                )
            )
            .statusBarsPadding()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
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
                IconButton(onClick = onBackToChat) {
                    Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back", tint = EspressoCharcoal)
                }
                Text(
                    text = if (isTe) "సరదా బ్రెయిన్ బ్రేక్" else "Interactive Mind Breathers",
                    fontWeight = FontWeight.Bold,
                    color = EspressoCharcoal,
                    fontSize = 15.sp,
                )
                Surface(
                    shape = RoundedCornerShape(50),
                    color = MochaCream,
                    modifier = Modifier.padding(end = 6.dp),
                ) {
                    Text(
                        text = "$score / $rounds",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = DeepBurgundy,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                    )
                }
            }
        }

        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            filters.forEach { (typeKey, label) ->
                FilterChip(
                    selected = selectedType == typeKey,
                    onClick = {
                        selectedType = typeKey
                        onFetchGame(typeKey)
                    },
                    label = { Text(label, fontSize = 12.sp) },
                )
            }
        }

        if (state.loadingGame) {
            CircularProgressIndicator(
                color = DeepBurgundy,
                modifier = Modifier.align(Alignment.CenterHorizontally),
            )
        } else if (state.currentGame != null) {
            MiniGameCard(
                game = state.currentGame,
                language = state.language,
                onRoundScored = { hit ->
                    rounds += 1
                    if (hit) score += 1
                },
                onAnother = { onFetchGame(selectedType) },
                onReturnToChat = onBackToChat,
            )
        }

        Spacer(modifier = Modifier.height(12.dp))
    }
}

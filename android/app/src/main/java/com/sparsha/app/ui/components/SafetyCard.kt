package com.sparsha.app.ui.components

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Call
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sparsha.app.data.remote.CrisisResourceDto
import com.sparsha.app.ui.theme.DeepBurgundy
import com.sparsha.app.ui.theme.DustyRose
import com.sparsha.app.ui.theme.EspressoCharcoal
import com.sparsha.app.ui.theme.MochaCream
import com.sparsha.app.ui.theme.WarmIvory

private fun openDialer(context: Context, telUri: String) {
    // Strictly ACTION_DIAL (opens dialer for user confirmation; never auto-calls)
    val intent = Intent(Intent.ACTION_DIAL, Uri.parse(telUri))
    context.startActivity(intent)
}

@Composable
fun SafetyCard(
    language: String,
    resources: List<CrisisResourceDto>,
    highRisk: Boolean,
) {
    val context = LocalContext.current
    val items = if (resources.isNotEmpty()) resources else listOf(
        CrisisResourceDto(
            id = "india_emergency",
            name = if (language == "te") "భారత అత్యవసర సేవలు" else "India Emergency Services",
            number = "112",
            telUri = "tel:112",
            description = if (language == "te") "24/7 జాతీయ అత్యవసర సహాయం" else "24/7 national emergency response",
            hours = "24/7",
        ),
        CrisisResourceDto(
            id = "tele_manas",
            name = if (language == "te") "టెలి-మానస్" else "Tele-MANAS Helpline",
            number = "14416",
            telUri = "tel:14416",
            description = if (language == "te") "ఉచిత 24/7 మానసిక ఆరోగ్య సహాయం" else "Free 24/7 tele-mental health support",
            hours = "24/7",
        ),
    )

    Surface(
        shape = RoundedCornerShape(24.dp),
        color = if (highRisk) MochaCream else DustyRose.copy(alpha = 0.25f),
        border = BorderStroke(1.5.dp, DeepBurgundy.copy(alpha = 0.45f)),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Icon(
                    imageVector = Icons.Rounded.Favorite,
                    contentDescription = null,
                    tint = DeepBurgundy,
                )
                Text(
                    text = if (language == "te") "ఇప్పుడే సహాయం పొందండి" else "Get help now",
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Bold,
                    color = EspressoCharcoal,
                )
            }

            Text(
                text = if (language == "te") {
                    "నేను AI సహాయకుడిని మాత్రమే—అత్యవసర సేవలకు స్వయంగా కాల్ చేయలేను. దగ్గరలో ఉన్న నమ్మకమైన వ్యక్తితో మాట్లాడి కింద ఉన్న నంబర్లకు కాల్ చేయండి."
                } else {
                    "As an AI companion, I can't contact emergency services for you. Please reach out to someone you trust nearby or tap below to open your phone dialer."
                },
                fontSize = 13.sp,
                color = EspressoCharcoal,
            )

            items.forEach { res ->
                Button(
                    onClick = { openDialer(context, res.telUri) },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = DeepBurgundy,
                        contentColor = WarmIvory,
                    ),
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column {
                            Text(res.name, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                            Text(res.description, fontSize = 11.sp, color = WarmIvory.copy(alpha = 0.85f))
                        }
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp),
                        ) {
                            Icon(Icons.Rounded.Call, contentDescription = null)
                            Text(res.number, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                        }
                    }
                }
            }
        }
    }
}

import sys
import json
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns
from sklearn.model_selection import train_test_split
from sklearn.naive_bayes import GaussianNB
from sklearn.linear_model import LogisticRegression
from sklearn.tree import DecisionTreeClassifier
from sklearn.neighbors import KNeighborsClassifier
from sklearn.metrics import accuracy_score, confusion_matrix, roc_curve, auc, classification_report
import os

# --- Setup ---
os.makedirs("results", exist_ok=True)
# ** VISUAL FIX: Use a light theme for plots to match the website **
plt.style.use('seaborn-v0_8-whitegrid')


# --- Data Loading and Preprocessing ---
try:
    dataset_path = sys.argv[1]
    data = pd.read_csv(dataset_path)
    target_column = data.columns[-1]
    X = data.drop(target_column, axis=1)
    y = data[target_column]
except Exception as e:
    print(f"Error loading or processing data: {e}")
    sys.exit(1)

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.25, random_state=42)

# --- Model Definitions ---
models = {
    "Naive Bayes": GaussianNB(),
    "Logistic Regression": LogisticRegression(max_iter=1000, solver='liblinear'),
    "Decision Tree": DecisionTreeClassifier(random_state=42),
    "K-Nearest Neighbors": KNeighborsClassifier()
}

# --- Training and Evaluation ---
results_data = {"models": {}}
accuracies = {}

# Plot for combined ROC Curve
fig_roc, ax_roc = plt.subplots(figsize=(10, 8))
ax_roc.plot([0, 1], [0, 1], 'k--', label='Baseline') # Baseline

for name, model in models.items():
    model.fit(X_train, y_train)
    y_pred = model.predict(X_test)
    y_prob = model.predict_proba(X_test)[:, 1]

    # --- Metrics ---
    acc = accuracy_score(y_test, y_pred)
    accuracies[name] = acc
    report = classification_report(y_test, y_pred, output_dict=True, zero_division=0)

    # --- Confusion Matrix Visualization ---
    cm = confusion_matrix(y_test, y_pred)
    fig_cm, ax_cm = plt.subplots(figsize=(6, 5))
    sns.heatmap(cm, annot=True, fmt='d', cmap='Blues', ax=ax_cm, annot_kws={"size": 14})
    ax_cm.set_title(f"{name} Confusion Matrix", fontsize=16)
    ax_cm.set_xlabel("Predicted", fontsize=12)
    ax_cm.set_ylabel("Actual", fontsize=12)
    cm_path = f"results/cm_{name.replace(' ', '_').lower()}.png"
    fig_cm.savefig(cm_path, bbox_inches='tight', pad_inches=0.1)
    plt.close(fig_cm)

    # --- ROC Curve Data ---
    fpr, tpr, _ = roc_curve(y_test, y_prob)
    roc_auc = auc(fpr, tpr)
    ax_roc.plot(fpr, tpr, label=f'{name} (AUC = {roc_auc:.2f})')

    # --- Store Results ---
    results_data["models"][name] = {
        "accuracy": acc,
        "classification_report": report,
        "plots": {
            "confusion_matrix": f"/{cm_path}"
        }
    }

# --- Finalize and Save Combined ROC Curve Plot ---
ax_roc.set_title('Receiver Operating Characteristic (ROC) Curves', fontsize=16)
ax_roc.set_xlabel('False Positive Rate', fontsize=12)
ax_roc.set_ylabel('True Positive Rate', fontsize=12)
ax_roc.legend(loc='lower right')
roc_path = "results/roc_curves_comparison.png"
fig_roc.savefig(roc_path, bbox_inches='tight', pad_inches=0.1)
plt.close(fig_roc)

# --- Save Final JSON Output ---
results_data["comparison_plots"] = {
    "roc_curves": f"/{roc_path}"
}
results_data["accuracies"] = accuracies

with open("results/metrics.json", "w") as f:
    json.dump(results_data, f, indent=4)

print("Analysis complete. Metrics and plots saved successfully.")